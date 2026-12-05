import type {
  ArmorPiece,
  ArmorSelection,
  Build,
  GameData,
  Monster,
  SavedBuild,
  Skill,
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
};

export function packBuild(build: Build): PackedBuild {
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

export function encodeBuild(build: Build): string {
  const json = JSON.stringify(packBuild(build));
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeBuild(code: string): Build | null {
  try {
    const base64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return unpackBuild(JSON.parse(json) as PackedBuild);
  } catch {
    return null;
  }
}

export function buildFromLocation(): Build | null {
  const match = window.location.hash.match(/^#b=(.+)$/);
  return match ? decodeBuild(match[1]) : null;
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
