import type {
  ArmorPiece,
  ArmorSelection,
  Build,
  GameData,
  Monster,
  SavedBuild,
  Skill,
  SkillSearchOptions,
  SkillSearchResult,
  SkillSearchTarget,
  Weapon,
  WeaponSelection,
} from "../types";
import { styleName, validStyleId } from "./styles";

export const PARTS = ["HEAD", "CHEST", "ARMS", "TORSO", "LEGS"] as const;

export function emptyBuild(): Build {
  return {
    name: "",
    weapon: null,
    armor: { HEAD: null, CHEST: null, ARMS: null, TORSO: null, LEGS: null },
    target: null,
  };
}

export async function loadGameData(): Promise<GameData> {
  const url = `${import.meta.env.BASE_URL}data/game.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`無法載入裝備資料（HTTP ${response.status}）`);
  return (await response.json()) as GameData;
}

export function indexData(data: GameData) {
  const skills = new Map<string, Skill>();
  data.skills.forEach((skill) => skills.set(skill.id, skill));
  const armor = new Map<string, ArmorPiece>();
  data.armor.forEach((piece) => armor.set(piece.id, piece));
  const weapons = new Map<string, Weapon>();
  data.weapons.forEach((weapon) => weapons.set(weapon.id, weapon));
  const monsters = new Map<string, Monster>();
  data.monsters.forEach((monster) => monsters.set(monster.id, monster));
  return { skills, armor, weapons, monsters };
}

export interface EquippedArmor {
  piece: ArmorPiece;
  selection: ArmorSelection;
  grade: ArmorPiece["grades"][number];
  defense: number;
}

export function armorGradeOf(piece: ArmorPiece, grade: number) {
  return piece.grades.find((entry) => entry.g === grade) ?? piece.grades[piece.grades.length - 1];
}

export function weaponGradeOf(weapon: Weapon, grade: number) {
  return weapon.grades.find((entry) => entry.g === grade) ?? weapon.grades[weapon.grades.length - 1];
}

export function equippedArmor(data: GameData, build: Build): (EquippedArmor | null)[] {
  return PARTS.map((part) => {
    const selection = build.armor[part];
    if (!selection) return null;
    const piece = data.armor.find((entry) => entry.id === selection.id);
    if (!piece) return null;
    const grade = armorGradeOf(piece, selection.grade);
    const defense = grade.def[Math.min(selection.level, grade.def.length) - 1] ?? 0;
    return { piece, selection, grade, defense };
  });
}

export interface SkillTotal {
  skill: Skill;
  level: number;
  /** Portion of `level` contributed by driftstones. */
  driftLevel: number;
  sources: string[];
}

export interface BuildStats {
  defense: number;
  attack: number;
  element: Weapon["element"];
  elementAttack: number;
  critical: number;
  sp: { name: string; level: number } | null;
  skills: SkillTotal[];
  weapon: Weapon | null;
  weaponGrade: Weapon["grades"][number] | null;
  armor: (EquippedArmor | null)[];
}

export function computeStats(data: GameData, build: Build): BuildStats {
  const armor = equippedArmor(data, build);
  const totals = new Map<string, SkillTotal>();

  const addSkill = (skillId: string, level: number, source: string, fromDrift = false) => {
    const skill = data.skills.find((entry) => entry.id === skillId);
    if (!skill) return;
    const current = totals.get(skillId) ?? { skill, level: 0, driftLevel: 0, sources: [] };
    current.level += level;
    if (fromDrift) current.driftLevel += level;
    if (!current.sources.includes(source)) current.sources.push(source);
    totals.set(skillId, current);
  };

  const weapon = build.weapon ? data.weapons.find((entry) => entry.id === build.weapon!.id) ?? null : null;
  const weaponGrade = weapon && build.weapon ? weaponGradeOf(weapon, build.weapon.grade) : null;
  const weaponLevel = weaponGrade && build.weapon ? weaponGrade.levels[Math.min(build.weapon.level, 5) - 1] : null;

  if (weapon && weaponGrade) {
    weaponGrade.skills.forEach(([id, level]) => addSkill(id, level, weapon.name));
  }

  armor.forEach((entry) => {
    if (!entry) return;
    entry.grade.skills.forEach(([id, level]) => addSkill(id, level, entry.piece.name));
    entry.selection.drifts.forEach((id) => {
      if (id) addSkill(id, 1, `${entry.piece.name}（漂移）`, true);
    });
  });

  const weaponType = data.weaponTypes.find((type) => type.id === weapon?.type);
  const skills = [...totals.values()].sort((a, b) => {
    const catA = data.skillCategories.findIndex((c) => c.id === a.skill.category);
    const catB = data.skillCategories.findIndex((c) => c.id === b.skill.category);
    if (catA !== catB) return catA - catB;
    return a.skill.name.localeCompare(b.skill.name, "zh-Hant");
  });

  return {
    defense: armor.reduce((sum, entry) => sum + (entry?.defense ?? 0), 0),
    attack: weaponLevel ? weaponLevel[0] : 0,
    element: weapon ? weapon.element : "NO_ELEMENT",
    elementAttack: weaponLevel ? weaponLevel[1] : 0,
    critical: weaponLevel ? weaponLevel[2] : 0,
    sp:
      weaponGrade?.sp && weaponType
        ? { name: weaponType.sp || weaponType.name, level: weaponGrade.sp[1] }
        : null,
    skills,
    weapon,
    weaponGrade,
    armor,
  };
}

export function skillLevelText(total: SkillTotal) {
  return `${Math.min(total.level, total.skill.max)}/${total.skill.max}`;
}

export function currentSkillLevel(total: SkillTotal) {
  return total.skill.levels.find((entry) => entry.lv === Math.min(total.level, total.skill.max)) ?? total.skill.levels[0];
}

/* ---------------------------------------------------------------- sharing */

type PackedArmorEntry =
  | [string, number, string[]]
  | [string, number, number, string[]];

type PackedBuild = {
  n?: string;
  w?: [string, number] | [string, number, number] | [string, number, number, string];
  /** Armor entries aligned with PARTS; the object form is the pre-2026-12-22 encoding. */
  a?: (PackedArmorEntry | null)[] | Record<string, PackedArmorEntry | null>;
  t?: string;
  /** Skill-search targets [skillId, level] so a shared result card can be restored. */
  s?: [string, number][];
  /** Skill-search options [includeWeaponSkills, includeDrifts] as 0/1. */
  o?: [number, number];
};

export interface SharedSearch {
  targets: SkillSearchTarget[];
  options: SkillSearchOptions;
}

export interface SharedBuild {
  build: Build;
  targets: SkillSearchTarget[];
  options: SkillSearchOptions;
}

export function packBuild(build: Build): PackedBuild {
  const packed: PackedBuild = {};
  if (build.name) packed.n = build.name;
  if (build.weapon) {
    packed.w = build.weapon.style
      ? [build.weapon.id, build.weapon.grade, build.weapon.level, build.weapon.style]
      : build.weapon.level === 1
        ? [build.weapon.id, build.weapon.grade]
        : [build.weapon.id, build.weapon.grade, build.weapon.level];
  }
  if (build.target) packed.t = build.target;
  packed.a = PARTS.map((part) => {
    const entry = build.armor[part];
    if (!entry) return null;
    return entry.level === 1
      ? ([entry.id, entry.grade, entry.drifts] as PackedArmorEntry)
      : ([entry.id, entry.grade, entry.level, entry.drifts] as PackedArmorEntry);
  });
  return packed;
}

export function unpackBuild(packed: PackedBuild): Build {
  const build = emptyBuild();
  build.name = packed.n ?? "";
  if (packed.w) {
    build.weapon = { id: packed.w[0], grade: packed.w[1], level: packed.w[2] ?? 1 };
    if (packed.w[3]) build.weapon.style = packed.w[3];
  }
  if (packed.t) build.target = packed.t;
  PARTS.forEach((part, index) => {
    const entry = Array.isArray(packed.a) ? packed.a[index] : packed.a?.[part];
    if (entry) {
      build.armor[part] = Array.isArray(entry[2])
        ? { id: entry[0], grade: entry[1], level: 1, drifts: entry[2] }
        : { id: entry[0], grade: entry[1], level: entry[2], drifts: entry[3] ?? [] };
    }
  });
  return build;
}

export function encodeBuild(build: Build, search?: SharedSearch): string {
  const packed = packBuild(build);
  if (search && search.targets.length) {
    packed.s = search.targets.map((target) => [target.id, target.level]);
    // Default options (weapon skills off, drifts on) are omitted.
    if (search.options.includeWeaponSkills || !search.options.includeDrifts) {
      packed.o = [search.options.includeWeaponSkills ? 1 : 0, search.options.includeDrifts ? 1 : 0];
    }
  }
  const json = JSON.stringify(packed);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShared(code: string): SharedBuild | null {
  try {
    const base64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const packed = JSON.parse(json) as PackedBuild;
    return {
      build: unpackBuild(packed),
      targets: (packed.s ?? [])
        .filter((entry) => Array.isArray(entry) && typeof entry[0] === "string" && entry[1] > 0)
        .map(([id, level]) => ({ id, level })),
      options: {
        includeWeaponSkills: packed.o ? packed.o[0] === 1 : false,
        includeDrifts: packed.o ? packed.o[1] === 1 : true,
      },
    };
  } catch {
    return null;
  }
}

export function decodeBuild(code: string): Build | null {
  return decodeShared(code)?.build ?? null;
}

export function sharedFromLocation(): SharedBuild | null {
  const match = window.location.hash.match(/^#b=(.+)$/);
  return match ? decodeShared(match[1]) : null;
}

export function buildFromLocation(): Build | null {
  return sharedFromLocation()?.build ?? null;
}

/**
 * Rebuild a search-result card from a shared build so the recipient sees the
 * exact set that was shared, without re-running the optimizer.
 */
export function resultFromBuild(
  data: GameData,
  build: Build,
  targets: SkillSearchTarget[],
  options: SkillSearchOptions,
): SkillSearchResult {
  const stats = computeStats(data, build);
  const achieved: Record<string, number> = {};
  stats.skills.forEach((total) => {
    achieved[total.skill.id] = total.level;
  });
  if (!options.includeWeaponSkills && stats.weapon && build.weapon) {
    // The shared weapon is context only; the original search did not count it.
    weaponGradeOf(stats.weapon, build.weapon.grade).skills.forEach(([id, level]) => {
      if (achieved[id]) achieved[id] = Math.max(0, achieved[id] - level);
    });
  }
  return { build, completion: targetScore(achieved, targets), achieved };
}

const PART_LABELS: Record<string, string> = {
  HEAD: "頭",
  CHEST: "身",
  ARMS: "腕",
  TORSO: "腰",
  LEGS: "腳",
};

/** Plain-text version of a result, for pasting into Facebook / LINE / forums. */
export function formatBuildText(
  data: GameData,
  build: Build,
  targets: SkillSearchTarget[],
  options: SkillSearchOptions,
  url?: string,
): string {
  const indexes = indexData(data);
  const skillName = (id: string) => indexes.skills.get(id)?.name ?? id;
  const result = resultFromBuild(data, build, targets, options);
  const percent = Math.round(result.completion * 100);
  const lines: string[] = [];

  const weapon = build.weapon ? indexes.weapons.get(build.weapon.id) : undefined;
  if (weapon && build.weapon) {
    const style = styleName(weapon.type, build.weapon.style);
    const title = weaponGradeOf(weapon, build.weapon.grade).name;
    lines.push(`【MHN 配裝】${title}${style ? `（${style}）` : ""}｜完成率 ${percent}%`);
  } else {
    lines.push(`【MHN 配裝】完成率 ${percent}%`);
  }

  PARTS.forEach((part) => {
    const selection = build.armor[part];
    const piece = selection ? indexes.armor.get(selection.id) : undefined;
    if (!selection || !piece) return;
    const maxGrade = piece.grades[piece.grades.length - 1].g;
    const grade = selection.grade < maxGrade ? ` G${selection.grade}` : "";
    const drifts = selection.drifts.filter(Boolean).map(skillName);
    lines.push(
      `${PART_LABELS[part]} ${piece.name}${grade}${drifts.length ? `＋石 ${drifts.join("、")}` : ""}`,
    );
  });

  const totals = computeStats(data, build).skills;
  if (targets.length) {
    const parts = targets.map((target) => {
      const got = result.achieved[target.id] ?? 0;
      const max = indexes.skills.get(target.id)?.max ?? target.level;
      return got >= target.level
        ? `${skillName(target.id)} Lv${Math.min(got, max)}`
        : `${skillName(target.id)} Lv${got}/${target.level}`;
    });
    const allAchieved = targets.every((target) => (result.achieved[target.id] ?? 0) >= target.level);
    lines.push(`技能：${parts.join("、")}（${allAchieved ? "目標全達成" : "目標未全達成"}）`);
    const extras = totals
      .filter((total) => !targets.some((target) => target.id === total.skill.id))
      .sort((a, b) => b.level - a.level)
      .map((total) => `${total.skill.name} Lv${Math.min(total.level, total.skill.max)}`);
    if (extras.length) lines.push(`額外技能：${extras.join("、")}`);
  } else if (totals.length) {
    const parts = [...totals]
      .sort((a, b) => b.level - a.level)
      .map((total) => `${total.skill.name} Lv${Math.min(total.level, total.skill.max)}`);
    lines.push(`技能：${parts.join("、")}`);
  }

  if (url) lines.push(`連結：${url}`);
  return lines.join("\n");
}

/* ------------------------------------------------------------ local store */

const STORAGE_KEY = "mhn-set-builder/builds/v1";

export function loadSavedBuilds(): SavedBuild[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedBuild[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedBuilds(builds: SavedBuild[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(builds));
  } catch {
    /* storage may be unavailable in private mode */
  }
}

export function describeWeapon(weapon: WeaponSelection | null, data: GameData) {
  if (!weapon) return "未選擇武器";
  const found = data.weapons.find((entry) => entry.id === weapon.id);
  if (!found) return "未選擇武器";
  const style = styleName(found.type, weapon.style);
  return `${found.name} G${weapon.grade}・Lv${weapon.level}${style ? `・${style}` : ""}`;
}

/* -------------------------------------------------------- skill optimizer */

type SearchState = {
  armor: Record<string, ArmorSelection>;
  totals: Record<string, number>;
};

function targetScore(totals: Record<string, number>, targets: SkillSearchTarget[]) {
  const wanted = targets.reduce((sum, target) => sum + target.level, 0);
  if (!wanted) return 0;
  return targets.reduce((sum, target) => sum + Math.min(target.level, totals[target.id] ?? 0), 0) / wanted;
}

function addSkillLevels(totals: Record<string, number>, skills: [string, number][]) {
  const next = { ...totals };
  skills.forEach(([id, level]) => {
    next[id] = (next[id] ?? 0) + level;
  });
  return next;
}

function bestDrifts(
  data: GameData,
  armor: Record<string, ArmorSelection>,
  totals: Record<string, number>,
  targets: SkillSearchTarget[],
) {
  const available = new Set(data.driftstones.flatMap((stone) => stone.skills.map(([id]) => id)));
  const nextTotals = { ...totals };
  const result: Record<string, string[]> = {};
  const slots: { part: string; index: number }[] = [];
  Object.entries(armor).forEach(([part, selection]) => {
    const piece = data.armor.find((entry) => entry.id === selection.id);
    const grade = piece ? armorGradeOf(piece, selection.grade) : null;
    for (let index = 0; index < (grade?.slots ?? 0); index += 1) slots.push({ part, index });
  });
  const ranked = [...targets].sort(
    (a, b) => (b.level - (nextTotals[b.id] ?? 0)) - (a.level - (nextTotals[a.id] ?? 0)),
  );
  slots.forEach(({ part, index }) => {
    const choice = ranked.find((target) => available.has(target.id) && (nextTotals[target.id] ?? 0) < target.level);
    if (!choice) return;
    result[part] ??= [];
    while (result[part].length <= index) result[part].push("");
    result[part][index] = choice.id;
    nextTotals[choice.id] = (nextTotals[choice.id] ?? 0) + 1;
  });
  return { drifts: result, totals: nextTotals };
}

/**
 * Finds five high-scoring combinations with a bounded beam search. It scores
 * the requested skill levels, so a target at Lv5 counts five times as much as
 * a target at Lv1. Highest available grade is used for every candidate.
 */
export function optimizeSkillBuilds(
  data: GameData,
  targets: SkillSearchTarget[],
  options: SkillSearchOptions,
  targetMonster: string | null = null,
  fixedWeapon: WeaponSelection | null = null,
): SkillSearchResult[] {
  if (!targets.length) return [];
  if (options.includeWeaponSkills && !fixedWeapon) return [];
  const beamWidth = 180;
  let beam: SearchState[] = [{ armor: {}, totals: {} }];

  for (const part of PARTS) {
    const pieces = data.armor.filter((piece) => piece.part === part);
    const expanded: SearchState[] = [];
    beam.forEach((state) => {
      pieces.forEach((piece) => {
        const grade = piece.grades[piece.grades.length - 1];
        expanded.push({
          armor: {
            ...state.armor,
            [part]: { id: piece.id, grade: grade.g, level: 1, drifts: [] },
          },
          totals: addSkillLevels(state.totals, grade.skills),
        });
      });
    });
    expanded.sort((a, b) => targetScore(b.totals, targets) - targetScore(a.totals, targets));
    beam = expanded.slice(0, beamWidth);
  }

  const weaponPool = fixedWeapon ? data.weapons.filter((weapon) => weapon.id === fixedWeapon.id) : data.weapons;
  const weaponCandidates = weaponPool
    .map((weapon) => {
      const grade = fixedWeapon ? weaponGradeOf(weapon, fixedWeapon.grade) : weapon.grades[weapon.grades.length - 1];
      return { weapon, grade, totals: addSkillLevels({}, grade.skills) };
    })
    .sort((a, b) => targetScore(b.totals, targets) - targetScore(a.totals, targets))
    .slice(0, 120);
  const results: SkillSearchResult[] = [];

  beam.forEach((state) => {
    const weaponOptions = options.includeWeaponSkills ? weaponCandidates : [null];
    weaponOptions.forEach((weaponOption) => {
      const weaponTotals = weaponOption ? addSkillLevels(state.totals, weaponOption.grade.skills) : state.totals;
      const driftResult = options.includeDrifts
        ? bestDrifts(data, state.armor, weaponTotals, targets)
        : { drifts: {}, totals: weaponTotals };
      const armor: Record<string, ArmorSelection | null> = {};
      PARTS.forEach((part) => {
        const selection = state.armor[part];
        armor[part] = selection ? { ...selection, drifts: driftResult.drifts[part] ?? [] } : null;
      });
      const build: Build = {
        name: "",
        target: targetMonster,
        weapon: weaponOption
          ? {
              id: weaponOption.weapon.id,
              grade: weaponOption.grade.g,
              level: 1,
              style: fixedWeapon ? validStyleId(weaponOption.weapon.type, fixedWeapon.style) : null,
            }
          : null,
        armor,
      };
      results.push({ build, completion: targetScore(driftResult.totals, targets), achieved: driftResult.totals });
    });
  });

  const unique = new Map<string, SkillSearchResult>();
  results
    .sort((a, b) => b.completion - a.completion)
    .forEach((result) => {
      const key = `${result.build.weapon?.id ?? "none"}|${PARTS.map((part) => result.build.armor[part]?.id).join(",")}|${PARTS.map((part) => result.build.armor[part]?.drifts.join(".")).join(",")}`;
      if (!unique.has(key)) unique.set(key, result);
    });
  return [...unique.values()].slice(0, 5);
}
