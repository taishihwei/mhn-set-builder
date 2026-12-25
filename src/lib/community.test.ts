import { describe, expect, it } from "vitest";
import { encodeBuild } from "./game";
import { apiBase } from "./community";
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
