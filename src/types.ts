export type ElementCode =
  | "NO_ELEMENT"
  | "FIRE"
  | "WATER"
  | "THUNDER"
  | "ICE"
  | "DRAGON"
  | "POISON"
  | "PARALYSIS"
  | "SLEEP"
  | "BLAST";

export interface ElementInfo {
  name: string;
  short: string;
  color: string;
}

export interface SkillLevel {
  lv: number;
  desc: string;
  effect: number[];
}

export interface Skill {
  id: string;
  name: string;
  /** Original zh name kept for search when a locale overlay is applied. */
  aliases?: string;
  category: string;
  max: number;
  levels: SkillLevel[];
}

export interface ArmorGrade {
  g: number;
  def: number[];
  slots: number;
  skills: [string, number][];
}

export interface ArmorPiece {
  id: string;
  name: string;
  aliases?: string;
  part: string;
  series: string;
  seriesName: string;
  /** Chronological series sequence from the official data (higher = released later). */
  seriesOrder?: number;
  image: string;
  grades: ArmorGrade[];
}

export interface WeaponGrade {
  g: number;
  name: string;
  levels: [number, number, number][];
  skills: [string, number][];
  sp: [string, number] | null;
}

export interface InsectGlaiveSpec {
  kinsectType: string;
  assetKey: string;
  attackType: "PIERCE" | "POWDER" | "SMASH";
  parameterType: "PARAMETER_TYPE_POWER" | "PARAMETER_TYPE_QUICK" | "PARAMETER_TYPE_STAMINA";
  attackAttribute: "ATTACK_ATTRIBUTE_CUT" | "ATTACK_ATTRIBUTE_BLUNT";
  attackLevel: string;
  staminaLevel: string;
  bonusKind: string;
  imageUrl: string;
}

export interface CustomizationSpec {
  customizable: boolean;
  styleSelectable: boolean;
}

export interface BowgunSpec {
  ammo: {
    type: { id: number; type: string; element: ElementCode; color: string };
    capacity: string;
    recoil: string;
    reload: string;
  }[];
}

export interface BowSpec {
  arrows: string[];
}

export interface SwitchAxeSpec {
  phialType: string;
  swordModeElementAttack: number;
}

export interface ChargeBladeSpec {
  phialType: string;
}

export interface GunlanceSpec {
  shellingType: string;
}

export interface HuntingHornSpec {
  melody: string[];
  uniquePattern: string;
}

export interface Weapon {
  id: string;
  name: string;
  aliases?: string;
  type: string;
  element: ElementCode;
  series: string;
  seriesName: string;
  /** Chronological series sequence from the official data (higher = released later). */
  seriesOrder?: number;
  image: string;
  grades: WeaponGrade[];
  customizationSpec?: CustomizationSpec;
  insectGlaiveSpec?: InsectGlaiveSpec;
  bowgunSpec?: BowgunSpec;
  bowSpec?: BowSpec;
  switchAxeSpec?: SwitchAxeSpec;
  chargeBladeSpec?: ChargeBladeSpec;
  gunlanceSpec?: GunlanceSpec;
  huntingHornSpec?: HuntingHornSpec;
}

export interface MonsterPart {
  name: string;
  break: string;
}

export interface MonsterItem {
  name: string;
  rarity: number;
  image: string;
}

export interface Monster {
  id: string;
  name: string;
  aliases?: string;
  weakness: ElementCode[];
  element: ElementCode[];
  habitat: string[];
  species: string;
  size: string;
  parts: MonsterPart[];
  items: MonsterItem[];
  description: string;
  tips: string;
  icon: string;
  cover: string;
  release: string;
  order: number;
}

export interface Driftstone {
  id: string;
  name: string;
  aliases?: string;
  points: number;
  image: string;
  skills: [string, number, number][];
  /** Featured skills only; full pool/weights unpublished (weights are 0). */
  weightUnknown?: boolean;
}

export interface NamedOption {
  id: string;
  name: string;
  sp?: string;
}

export interface GameData {
  meta: {
    generatedAt: string;
    source: string;
    counts: Record<string, number>;
  };
  elements: Record<ElementCode, ElementInfo>;
  skillCategories: NamedOption[];
  armorParts: NamedOption[];
  weaponTypes: NamedOption[];
  skills: Skill[];
  armor: ArmorPiece[];
  weapons: Weapon[];
  monsters: Monster[];
  driftstones: Driftstone[];
  /** Localized official spec terms (kinsect types/bonuses), overlay only. */
  terms?: Record<string, string>;
}

export interface ArmorSelection {
  id: string;
  grade: number;
  level: number;
  drifts: string[];
}

export interface WeaponSelection {
  id: string;
  grade: number;
  level: number;
  /** Selected weapon style id (see lib/styles.ts); null/absent = no style. */
  style?: string | null;
}

export interface Build {
  name: string;
  weapon: WeaponSelection | null;
  armor: Record<string, ArmorSelection | null>;
  target: string | null;
}

export interface SavedBuild extends Build {
  savedId: string;
  updatedAt: number;
}

export interface SkillSearchTarget {
  id: string;
  level: number;
}

export interface SkillSearchOptions {
  includeWeaponSkills: boolean;
  includeDrifts: boolean;
}

export interface SkillSearchResult {
  build: Build;
  completion: number;
  achieved: Record<string, number>;
}
