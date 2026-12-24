/**
 * Pure validation helpers for the community builds API.
 * Shared by the Pages Functions and unit-tested from src/lib/community.test.ts.
 * No Cloudflare/D1 dependencies here.
 */

export const WEAPON_TYPES = [
  "GREAT_SWORD",
  "SWORD_SHIELD",
  "DUAL_BLADES",
  "LONG_SWORD",
  "HAMMER",
  "HUNTING_HORN",
  "LANCE",
  "GUNLANCE",
  "SWITCH_AXE",
  "CHARGE_BLADE",
  "INSECT_GLAIVE",
  "BOW",
  "HEAVY_BOWGUN",
  "LIGHT_BOWGUN",
];

export const LIMITS = {
  titleMax: 60,
  authorMax: 24,
  codeMax: 4000,
  searchTextMax: 1000,
  skillsMax: 40,
  publishWindowMs: 10 * 60 * 1000,
  publishMaxInWindow: 3,
  reportHideThreshold: 3,
  pageLimitDefault: 20,
  pageLimitMax: 50,
};

const ID_PATTERN = /^[A-Za-z0-9_.-]{1,80}$/;

function cleanText(value, max) {
  if (typeof value !== "string") return null;
  // Strip control characters and collapse whitespace; length counts code points.
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if ([...cleaned].length > max) return null;
  return cleaned;
}

/**
 * Decode the site's build code (base64url JSON, see src/lib/game.ts
 * packBuild) just far enough to validate its shape and read the weapon id.
 * Returns { weaponId, style } or null when the code is malformed.
 */
export function parseBuildCode(code) {
  if (typeof code !== "string" || code.length === 0 || code.length > LIMITS.codeMax) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let packed;
  try {
    const base64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    packed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
  if (!packed || typeof packed !== "object" || Array.isArray(packed)) return null;
  const weapon = packed.w;
  if (!Array.isArray(weapon) || weapon.length < 3 || weapon.length > 4) return null;
  const [weaponId, grade, level, style] = weapon;
  if (typeof weaponId !== "string" || !ID_PATTERN.test(weaponId)) return null;
  if (!Number.isInteger(grade) || grade < 1 || grade > 10) return null;
  if (!Number.isInteger(level) || level < 1 || level > 5) return null;
  if (style !== undefined && (typeof style !== "string" || !ID_PATTERN.test(style))) return null;
  if (packed.a !== undefined) {
    if (!packed.a || typeof packed.a !== "object" || Array.isArray(packed.a)) return null;
    for (const part of ["HEAD", "CHEST", "ARMS", "TORSO", "LEGS"]) {
      const entry = packed.a[part];
      if (entry === null || entry === undefined) continue;
      if (!Array.isArray(entry) || entry.length !== 4) return null;
      const [armorId, armorGrade, armorLevel, drifts] = entry;
      if (typeof armorId !== "string" || !ID_PATTERN.test(armorId)) return null;
      if (!Number.isInteger(armorGrade) || armorGrade < 1 || armorGrade > 10) return null;
      if (!Number.isInteger(armorLevel) || armorLevel < 1 || armorLevel > 5) return null;
      if (!Array.isArray(drifts) || drifts.length > 3) return null;
      if (!drifts.every((drift) => typeof drift === "string" && (drift === "" || ID_PATTERN.test(drift)))) {
        return null;
      }
    }
  }
  return { weaponId, style: style ?? null };
}

/**
 * Validate a publish payload. The frontend computes the skill summary and
 * search text (it has the game data; the Worker does not), the backend
 * validates shapes and caps lengths. Returns { value } or { error }.
 */
export function validatePublish(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "invalid_body" };
  const title = cleanText(body.title, LIMITS.titleMax);
  if (!title) return { error: "invalid_title" };
  const author = body.author === undefined || body.author === "" ? "" : cleanText(body.author, LIMITS.authorMax);
  if (author === null) return { error: "invalid_author" };
  const parsed = parseBuildCode(body.code);
  if (!parsed) return { error: "invalid_code" };
  if (typeof body.weaponType !== "string" || !WEAPON_TYPES.includes(body.weaponType)) {
    return { error: "invalid_weapon_type" };
  }
  if (body.weaponId !== undefined && body.weaponId !== parsed.weaponId) {
    return { error: "weapon_mismatch" };
  }
  let skills = [];
  if (body.skills !== undefined) {
    if (!Array.isArray(body.skills) || body.skills.length > LIMITS.skillsMax) {
      return { error: "invalid_skills" };
    }
    for (const entry of body.skills) {
      if (!entry || typeof entry !== "object") return { error: "invalid_skills" };
      if (typeof entry.id !== "string" || !ID_PATTERN.test(entry.id)) return { error: "invalid_skills" };
      if (!Number.isInteger(entry.level) || entry.level < 1 || entry.level > 10) {
        return { error: "invalid_skills" };
      }
      skills.push({ id: entry.id, level: entry.level });
    }
  }
  const searchText = cleanText(body.searchText ?? "", LIMITS.searchTextMax);
  if (searchText === null) return { error: "invalid_search_text" };
  return {
    value: {
      title,
      author,
      code: body.code,
      weaponId: parsed.weaponId,
      weaponType: body.weaponType,
      style: parsed.style,
      skills,
      // Title/author always searchable even if the client sent no search text.
      searchText: `${title} ${author} ${searchText}`.toLowerCase().slice(0, LIMITS.searchTextMax),
    },
  };
}

/** Parse and clamp list query parameters. */
export function parseListQuery(searchParams) {
  const weaponType = searchParams.get("weaponType") ?? "";
  const weaponId = searchParams.get("weaponId") ?? "";
  const keyword = (searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
  const sort = searchParams.get("sort") === "likes" ? "likes" : "newest";
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "", 10);
  const rawOffset = Number.parseInt(searchParams.get("offset") ?? "", 10);
  return {
    weaponType: WEAPON_TYPES.includes(weaponType) ? weaponType : "",
    weaponId: ID_PATTERN.test(weaponId) ? weaponId : "",
    keyword,
    sort,
    limit: Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), LIMITS.pageLimitMax)
      : LIMITS.pageLimitDefault,
    offset: Number.isFinite(rawOffset) ? Math.min(Math.max(rawOffset, 0), 10000) : 0,
  };
}

/** Escape a keyword for use inside a LIKE ... ESCAPE '\' pattern. */
export function likePattern(keyword) {
  return `%${keyword.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function shouldHide(reportCount) {
  return reportCount >= LIMITS.reportHideThreshold;
}

export function isRateLimited(recentCount) {
  return recentCount >= LIMITS.publishMaxInWindow;
}
