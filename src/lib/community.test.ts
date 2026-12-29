import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeBuild, sortSkillTotals } from "./game";
import {
  adminDeleteCommunityBuild,
  apiBase,
  clearAdminToken,
  CommunityApiError,
  listCommunityBuilds,
  loadAdminToken,
  saveAdminToken,
} from "./community";
import type { Build } from "../types";
import {
  isRateLimited,
  likePattern,
  parseBuildCode,
  parseListQuery,
  shouldHide,
  validatePublish,
} from "../../functions/_lib/validate.js";
import { publicBuild } from "../../functions/_lib/http.js";

const build: Build = {
  name: "測試",
  weapon: { id: "GREATJAGRAS_SWORDSHIELD", grade: 10, level: 5, style: "drill-slash" },
  armor: {
    HEAD: { id: "ORE_HEAD", grade: 10, level: 5, drifts: ["CRITICAL_EYE"] },
    CHEST: null,
    ARMS: null,
    TORSO: null,
    LEGS: null,
  },
  target: null,
};
const code = encodeBuild(build);

describe("parseBuildCode", () => {
  it("accepts a real encoded build and reads weapon/style", () => {
    expect(parseBuildCode(code)).toEqual({ weaponId: "GREATJAGRAS_SWORDSHIELD", style: "drill-slash" });
  });

  it("rejects garbage, oversized and weapon-less codes", () => {
    expect(parseBuildCode("not-a-build!!!")).toBeNull();
    expect(parseBuildCode("")).toBeNull();
    expect(parseBuildCode("a".repeat(4001))).toBeNull();
    expect(parseBuildCode(encodeBuild({ ...build, weapon: null }))).toBeNull();
  });

  it("rejects out-of-range grades and drift entries", () => {
    const badGrade = encodeBuild({ ...build, weapon: { id: "X", grade: 99, level: 1 } });
    expect(parseBuildCode(badGrade)).toBeNull();
  });
});

describe("validatePublish", () => {
  const valid = {
    title: "日常狩獵配裝",
    author: "獵人",
    code,
    weaponId: "GREATJAGRAS_SWORDSHIELD",
    weaponType: "SWORD_SHIELD",
    skills: [{ id: "CRITICAL_EYE", level: 5 }],
    searchText: "搔鳥 看破",
  };

  it("accepts a valid payload and builds lowercase search text", () => {
    const { value, error } = validatePublish(valid);
    expect(error).toBeUndefined();
    expect(value.weaponId).toBe("GREATJAGRAS_SWORDSHIELD");
    expect(value.searchText).toContain("日常狩獵配裝");
    expect(value.searchText).toContain("看破");
  });

  it("allows an empty author (anonymous)", () => {
    expect(validatePublish({ ...valid, author: "" }).value.author).toBe("");
    expect(validatePublish({ ...valid, author: undefined }).value.author).toBe("");
  });

  it("rejects long titles/authors and empty titles", () => {
    expect(validatePublish({ ...valid, title: "題".repeat(61) }).error).toBe("invalid_title");
    expect(validatePublish({ ...valid, title: "   " }).error).toBe("invalid_title");
    expect(validatePublish({ ...valid, author: "名".repeat(25) }).error).toBe("invalid_author");
  });

  it("rejects unknown weapon types and weapon id mismatch", () => {
    expect(validatePublish({ ...valid, weaponType: "GUN" }).error).toBe("invalid_weapon_type");
    expect(validatePublish({ ...valid, weaponId: "OTHER" }).error).toBe("weapon_mismatch");
  });

  it("rejects malformed skill summaries", () => {
    expect(validatePublish({ ...valid, skills: [{ id: "bad id!", level: 1 }] }).error).toBe("invalid_skills");
    expect(validatePublish({ ...valid, skills: [{ id: "CRITICAL_EYE", level: 99 }] }).error).toBe(
      "invalid_skills",
    );
    expect(
      validatePublish({ ...valid, skills: Array.from({ length: 41 }, () => ({ id: "A", level: 1 })) }).error,
    ).toBe("invalid_skills");
  });

  it("strips control characters from text fields", () => {
    const { value } = validatePublish({ ...valid, title: "a\u0000b\nc" });
    expect(value.title).toBe("a b c");
  });
});

describe("parseListQuery", () => {
  it("clamps pagination and defaults sort to newest", () => {
    const query = parseListQuery(new URLSearchParams("limit=999&offset=-5"));
    expect(query.limit).toBe(50);
    expect(query.offset).toBe(0);
    expect(query.sort).toBe("newest");
  });

  it("keeps valid filters and drops invalid ones", () => {
    const query = parseListQuery(
      new URLSearchParams("weaponType=BOW&weaponId=BAD%20ID&sort=likes&q=%20Fire%20"),
    );
    expect(query.weaponType).toBe("BOW");
    expect(query.weaponId).toBe("");
    expect(query.sort).toBe("likes");
    expect(query.keyword).toBe("fire");
    expect(parseListQuery(new URLSearchParams("weaponType=GUN")).weaponType).toBe("");
  });
});

describe("moderation helpers", () => {
  it("hides at the report threshold", () => {
    expect(shouldHide(2)).toBe(false);
    expect(shouldHide(3)).toBe(true);
  });

  it("rate limits at 3 publishes per window", () => {
    expect(isRateLimited(2)).toBe(false);
    expect(isRateLimited(3)).toBe(true);
  });

  it("escapes LIKE wildcards in keywords", () => {
    expect(likePattern("100%_x\\")).toBe("%100\\%\\_x\\\\%");
  });
});

describe("apiBase", () => {
  it("uses same-origin on mhnice and the mhnice origin elsewhere", () => {
    expect(apiBase("mhnice.pages.dev")).toBe("");
    expect(apiBase("taishihwei.github.io")).toBe("https://mhnice.pages.dev");
    expect(apiBase("localhost")).toBe("https://mhnice.pages.dev");
  });
});

describe("admin token", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubStorage() {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    });
    return store;
  }

  it("saves, loads and clears the token in localStorage", () => {
    const store = stubStorage();
    expect(loadAdminToken()).toBe("");
    saveAdminToken("secret-token");
    expect(store.get("mhn-admin-token")).toBe("secret-token");
    expect(loadAdminToken()).toBe("secret-token");
    clearAdminToken();
    expect(loadAdminToken()).toBe("");
  });

  it("admin delete sends DELETE with the X-Admin-Token header", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });
    await expect(adminDeleteCommunityBuild("abc123", "secret-token")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://mhnice.pages.dev/api/builds/abc123");
    expect(calls[0].init?.method).toBe("DELETE");
    expect(calls[0].init?.headers).toMatchObject({ "X-Admin-Token": "secret-token" });
  });

  it("surfaces a wrong token as a 403 CommunityApiError", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: "forbidden" }),
    }));
    const error = await adminDeleteCommunityBuild("abc123", "wrong").catch((caught) => caught);
    expect(error).toBeInstanceOf(CommunityApiError);
    expect(error.status).toBe(403);
    expect(error.code).toBe("forbidden");
  });
});

describe("sourceUrl", () => {
  it("publicBuild exposes source_url and defaults to null", () => {
    const row = {
      id: "abc", title: "t", author: "a", code, weapon_id: "W",
      weapon_type: "BOW", style: null, skills: "[]", likes: 0, created_at: 1,
      source_url: "https://facebook.com/groups/mhnowtw/permalink/1/",
    };
    expect(publicBuild(row).sourceUrl).toBe(row.source_url);
    expect(publicBuild({ ...row, source_url: undefined }).sourceUrl).toBeNull();
  });

  it("public publish payload cannot set a source url", () => {
    const { value, error } = validatePublish({
      title: "t", author: "", code, weaponType: "SWORD_SHIELD",
      sourceUrl: "https://example.com", source_url: "https://example.com",
    });
    expect(error).toBeUndefined();
    expect(value).not.toHaveProperty("sourceUrl");
    expect(value).not.toHaveProperty("source_url");
  });
});

describe("sortSkillTotals", () => {
  const mk = (name: string, level: number, max: number) => ({
    skill: { id: name, name, max },
    level,
    driftLevel: 0,
  }) as never;

  it("orders by actual level desc, maxed first on ties, then name", () => {
    const sorted = sortSkillTotals([
      mk("反彈", 1, 5),
      mk("SP技能威力提升", 4, 5),
      mk("鎖定", 1, 1),
      mk("蓄力【麻痺】", 3, 3),
      mk("破壞王【SP技能】", 2, 5),
      mk("果敢", 1, 3),
      mk("防禦", 2, 5),
    ]);
    expect(sorted.map((s) => s.skill.name)).toEqual([
      "SP技能威力提升",
      "蓄力【麻痺】",
      "破壞王【SP技能】",
      "防禦",
      "鎖定",
      "反彈",
      "果敢",
    ]);
  });
});

describe("listCommunityBuilds retry", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("retries once after a 5xx response", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls++;
      if (calls === 1) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ builds: [], total: 0, limit: 20, offset: 0 }) };
    });
    await expect(listCommunityBuilds({})).resolves.toMatchObject({ total: 0 });
    expect(calls).toBe(2);
  });

  it("retries once after a network error, then surfaces failure", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls++;
      throw new Error("offline");
    });
    await expect(listCommunityBuilds({})).rejects.toMatchObject({ code: "network" });
    expect(calls).toBe(2);
  });
});
