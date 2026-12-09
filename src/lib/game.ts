import type {
  ArmorPiece,
  ArmorSelection,
  Build,
  BuildShareSearch,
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

  const addSkill = (skillId: string, level: number, source: string) => {
    const skill = data.skills.find((entry) => entry.id === skillId);
    if (!skill) return;
    const current = totals.get(skillId) ?? { skill, level: 0, sources: [] };
    current.level += level;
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
      if (id) addSkill(id, 1, `${entry.piece.name}（漂移）`);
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

type PackedBuild = {
  n?: string;
  w?: [string, number, number];
  a?: Record<string, [string, number, number, string[]] | null>;
  t?: string;
  s?: {
    t?: [string, number][];
    w?: boolean;
    d?: boolean;
  };
};

export function packBuild(build: Build, search?: BuildShareSearch): PackedBuild {
  const packed: PackedBuild = {};
  if (build.name) packed.n = build.name;
  if (build.weapon) packed.w = [build.weapon.id, build.weapon.grade, build.weapon.level];
  if (build.target) packed.t = build.target;
  const armor: PackedBuild["a"] = {};
  PARTS.forEach((part) => {
    const entry = build.armor[part];
    armor[part] = entry ? [entry.id, entry.grade, entry.level, entry.drifts] : null;
  });
  packed.a = armor;
  if (search) {
    packed.s = {
      t: search.targets.map((target) => [target.id, target.level]),
      w: search.options.includeWeaponSkills,
      d: search.options.includeDrifts,
    };
  }
  return packed;
}

export function unpackBuild(packed: PackedBuild): Build {
  const build = emptyBuild();
  build.name = packed.n ?? "";
  if (packed.w) build.weapon = { id: packed.w[0], grade: packed.w[1], level: packed.w[2] };
  if (packed.t) build.target = packed.t;
  PARTS.forEach((part) => {
    const entry = packed.a?.[part];
    if (entry) {
      build.armor[part] = { id: entry[0], grade: entry[1], level: entry[2], drifts: entry[3] ?? [] };
    }
  });
  return build;
}

export function encodeBuild(build: Build, search?: BuildShareSearch): string {
  const json = JSON.stringify(packBuild(build, search));
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeBuild(code: string): Build | null {
  try {
    return unpackBuild(decodePacked(code));
  } catch {
    return null;
  }
}

function decodePacked(code: string): PackedBuild {
  const base64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as PackedBuild;
}

export function sharedBuildFromLocation(): { build: Build; search: BuildShareSearch | null } | null {
  const match = window.location.hash.match(/^#b=(.+)$/);
  if (!match) return null;
  try {
    const packed = decodePacked(match[1]);
    const search = packed.s
      ? {
          targets: (packed.s.t ?? [])
            .filter(([id, level]) => typeof id === "string" && Number.isFinite(level))
            .map(([id, level]) => ({ id, level })),
          options: {
            includeWeaponSkills: Boolean(packed.s.w),
            includeDrifts: Boolean(packed.s.d),
          },
        }
      : null;
    return { build: unpackBuild(packed), search };
  } catch {
    return null;
  }
}

export function buildFromLocation(): Build | null {
  return sharedBuildFromLocation()?.build ?? null;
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
  return `${found.name} G${weapon.grade}・Lv${weapon.level}`;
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
        weapon: weaponOption ? { id: weaponOption.weapon.id, grade: weaponOption.grade.g, level: 1 } : null,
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
