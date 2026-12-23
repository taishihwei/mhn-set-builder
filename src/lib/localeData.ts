import type { GameData } from "../types";
import type { Locale } from "./i18n";

/**
 * Name overlay produced by scripts/build_locale.py
 * (public/data/locale-<locale>.json). It carries only localized text,
 * keyed by the same ids as the zh game.json, which stays the single
 * source for stats. Anything missing falls back to the zh text, and the
 * original zh names are kept in `aliases` so search still matches them.
 */
export interface LocaleOverlay {
  locale: string;
  elements: Record<string, { name: string; short: string }>;
  weaponTypes: Record<string, string>;
  armorParts: Record<string, string>;
  skillCategories: Record<string, string>;
  skills: Record<string, { name: string; levels?: Record<string, string> }>;
  weapons: Record<
    string,
    { name: string; seriesName?: string; grades?: Record<string, string> }
  >;
  armor: Record<string, { name: string; seriesName?: string }>;
  monsters: Record<
    string,
    {
      name: string;
      habitat?: string[];
      species?: string;
      size?: string;
      parts?: { name: string; break: string }[];
      items?: string[];
      description?: string;
      tips?: string;
    }
  >;
  driftstones: Record<string, string>;
  /** Official spec terms (kinsect types/bonuses) by guideTranslations key. */
  terms?: Record<string, string>;
  /** Weapon style names by stable style id (see lib/styles.ts). */
  styles?: Record<string, string>;
  /** SP skill names by weapon type id. */
  spNames?: Record<string, string>;
  /** Descriptive series labels by series id (event gear, bone series). */
  seriesNames?: Record<string, string>;
}

export async function loadLocaleOverlay(locale: Locale): Promise<LocaleOverlay> {
  const url = `${import.meta.env.BASE_URL}data/locale-${locale}.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`locale overlay HTTP ${response.status}`);
  return (await response.json()) as LocaleOverlay;
}

/** Returns a copy of `data` with overlay text applied; stats untouched. */
export function applyLocale(data: GameData, overlay: LocaleOverlay): GameData {
  const seriesName = (series: string, entryName: string | undefined, fallback: string) =>
    overlay.seriesNames?.[series] ?? entryName ?? fallback;

  return {
    ...data,
    elements: Object.fromEntries(
      Object.entries(data.elements).map(([code, info]) => [
        code,
        overlay.elements[code] ? { ...info, ...overlay.elements[code] } : info,
      ]),
    ) as GameData["elements"],
    weaponTypes: data.weaponTypes.map((entry) => ({
      ...entry,
      name: overlay.weaponTypes[entry.id] ?? entry.name,
      sp: overlay.spNames?.[entry.id] ?? entry.sp,
    })),
    armorParts: data.armorParts.map((entry) => ({
      ...entry,
      name: overlay.armorParts[entry.id] ?? entry.name,
    })),
    skillCategories: data.skillCategories.map((entry) => ({
      ...entry,
      name: overlay.skillCategories[entry.id] ?? entry.name,
    })),
    skills: data.skills.map((skill) => {
      const entry = overlay.skills[skill.id];
      if (!entry) return skill;
      return {
        ...skill,
        name: entry.name,
        aliases: skill.name,
        levels: skill.levels.map((level) => ({
          ...level,
          desc: entry.levels?.[String(level.lv)] ?? level.desc,
        })),
      };
    }),
    weapons: data.weapons.map((weapon) => {
      const entry = overlay.weapons[weapon.id];
      const name = entry?.name ?? weapon.name;
      return {
        ...weapon,
        name,
        seriesName: seriesName(weapon.series, entry?.seriesName, weapon.seriesName),
        aliases: [weapon.name, weapon.seriesName, ...weapon.grades.map((g) => g.name)].join(" "),
        grades: weapon.grades.map((grade) => ({
          ...grade,
          name: entry?.grades?.[String(grade.g)] ?? (entry ? name : grade.name),
        })),
      };
    }),
    armor: data.armor.map((piece) => {
      const entry = overlay.armor[piece.id];
      return {
        ...piece,
        name: entry?.name ?? piece.name,
        seriesName: seriesName(piece.series, entry?.seriesName, piece.seriesName),
        aliases: `${piece.name} ${piece.seriesName}`,
      };
    }),
    monsters: data.monsters.map((monster) => {
      const entry = overlay.monsters[monster.id];
      if (!entry) return monster;
      return {
        ...monster,
        name: entry.name,
        habitat: entry.habitat ?? monster.habitat,
        species: entry.species ?? monster.species,
        size: entry.size ?? monster.size,
        parts:
          entry.parts && entry.parts.length === monster.parts.length
            ? entry.parts
            : monster.parts,
        items: monster.items.map((item, index) => ({
          ...item,
          name: entry.items?.[index] ?? item.name,
        })),
        description: entry.description ?? monster.description,
        tips: entry.tips ?? monster.tips,
        aliases: `${monster.name} ${monster.species}`,
      };
    }),
    driftstones: data.driftstones.map((stone) => ({
      ...stone,
      name: overlay.driftstones[stone.id] ?? stone.name,
      aliases: stone.name,
    })),
    terms: overlay.terms ?? {},
  };
}
