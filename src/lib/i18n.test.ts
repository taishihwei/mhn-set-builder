import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { detectLocale, DICTIONARIES, translate } from "./i18n";
import { applyLocale, type LocaleOverlay } from "./localeData";
import { styleName, WEAPON_STYLES } from "./styles";
import type { GameData } from "../types";

const gameData = JSON.parse(fs.readFileSync("public/data/game.json", "utf8")) as GameData;
const overlay = JSON.parse(
  fs.readFileSync("public/data/locale-en.json", "utf8"),
) as LocaleOverlay;

describe("i18n dictionary", () => {
  it("en dictionary has exactly the zh keys", () => {
    expect(Object.keys(DICTIONARIES.en).sort()).toEqual(Object.keys(DICTIONARIES.zh).sort());
  });

  it("no dictionary value is empty", () => {
    for (const dict of Object.values(DICTIONARIES)) {
      for (const value of Object.values(dict)) expect(value.length).toBeGreaterThan(0);
    }
  });

  it("placeholders match between zh and en", () => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(DICTIONARIES.zh) as (keyof typeof DICTIONARIES.zh)[]) {
      expect(placeholders(DICTIONARIES.en[key]), key).toEqual(placeholders(DICTIONARIES.zh[key]));
    }
  });

  it("translate interpolates variables", () => {
    expect(translate("zh", "weaponPicker.count", { count: 826 })).toBe("共 826 把武器");
    expect(translate("en", "weaponPicker.count", { count: 826 })).toBe("826 weapons");
  });
});

describe("detectLocale", () => {
  it("?lang= wins over storage and browser language", () => {
    expect(detectLocale("?lang=en", "zh", "zh-TW")).toBe("en");
    expect(detectLocale("?lang=zh", "en", "en-US")).toBe("zh");
  });

  it("stored choice wins over browser language", () => {
    expect(detectLocale("", "en", "zh-TW")).toBe("en");
    expect(detectLocale("", "zh", "en-US")).toBe("zh");
  });

  it("falls back to browser language, defaulting to zh", () => {
    expect(detectLocale("", null, "en-GB")).toBe("en");
    expect(detectLocale("", null, "zh-TW")).toBe("zh");
    expect(detectLocale("", null, "ja-JP")).toBe("zh");
    expect(detectLocale("?lang=ja", null, undefined)).toBe("zh");
  });
});

describe("English name overlay coverage", () => {
  const coverage = (items: { id: string }[], table: Record<string, unknown>) =>
    items.filter((item) => item.id in table).length;

  it("covers all official gear; only unverified event items fall back", () => {
    // Carnival 2026 (14 weapons / 5 armor) and Guardian armor (5) have no
    // verified official English names yet and intentionally fall back to zh.
    expect(coverage(gameData.weapons, overlay.weapons)).toBe(gameData.weapons.length - 14);
    expect(coverage(gameData.armor, overlay.armor)).toBe(gameData.armor.length - 10);
    expect(coverage(gameData.skills, overlay.skills)).toBe(gameData.skills.length - 2);
    expect(coverage(gameData.monsters, overlay.monsters)).toBe(gameData.monsters.length);
    expect(coverage(gameData.driftstones, overlay.driftstones)).toBe(gameData.driftstones.length);
  });

  it("overlay contains no Chinese text", () => {
    expect(JSON.stringify(overlay)).not.toMatch(/[一-鿿]/);
  });

  it("every weapon style has an official English name", () => {
    for (const styles of Object.values(WEAPON_STYLES)) {
      for (const style of styles) {
        expect(style.nameEn.length).toBeGreaterThan(0);
        expect(overlay.styles?.[style.id]).toBe(style.nameEn);
      }
    }
    expect(styleName("LONG_SWORD", "spirit-reckoning", "en")).toBe("Spirit Reckoning");
    expect(styleName("LONG_SWORD", "spirit-reckoning")).toBe("氣刃無雙斬");
  });
});

describe("applyLocale", () => {
  const en = applyLocale(gameData, overlay);

  it("translates names but keeps stats identical", () => {
    expect(en.weapons.length).toBe(gameData.weapons.length);
    en.weapons.forEach((weapon, index) => {
      const base = gameData.weapons[index];
      expect(weapon.grades.map((g) => g.levels)).toEqual(base.grades.map((g) => g.levels));
      expect(weapon.seriesOrder).toBe(base.seriesOrder);
    });
    en.armor.forEach((piece, index) => {
      expect(piece.grades).toEqual(gameData.armor[index].grades);
    });
  });

  it("keeps zh names in aliases for search", () => {
    const weapon = en.weapons.find((entry) => entry.id === "BONE_GREATSWORD");
    expect(weapon?.name).toBe("Bone Blade");
    expect(weapon?.seriesName).toBe("Bone Series");
    expect(weapon?.aliases).toContain(gameData.weapons.find((w) => w.id === "BONE_GREATSWORD")!.name);
    const skill = en.skills.find((entry) => entry.id === "FIGHTING_SPIRIT");
    expect(skill?.name).toBe("Fighting Spirit");
    expect(skill?.aliases).toBe("鬥氣活性");
  });

  it("falls back to zh for unverified event gear, with English series label", () => {
    const carnival = en.weapons.find((entry) => entry.id === "EVENT_CARNIVAL2026_GREAT_SWORD");
    const base = gameData.weapons.find((entry) => entry.id === "EVENT_CARNIVAL2026_GREAT_SWORD");
    expect(carnival?.name).toBe(base?.name);
    expect(carnival?.seriesName).toBe("Event: Carnival 2026");
    const hope = en.weapons.find((entry) => entry.id === "HOPE_GREAT_SWORD");
    expect(hope?.name).toBe("Hope Blade");
    expect(hope?.grades.every((grade) => grade.name === "Hope Blade")).toBe(true);
  });

  it("translates types, parts, categories, elements, SP names and terms", () => {
    expect(en.weaponTypes.find((t) => t.id === "GREAT_SWORD")).toMatchObject({
      name: "Great Sword",
      sp: "True Charged Slash",
    });
    expect(en.armorParts.map((p) => p.name)).toEqual(["Head", "Chest", "Arms", "Waist", "Legs"]);
    expect(en.elements.FIRE.name).toBe("Fire");
    expect(en.terms?.["BONUS_PIERCE_TYPE_1"]).toBe("Follow-Up Bonus");
  });

  it("translates monster guide text", () => {
    const jagras = en.monsters.find((monster) => monster.id === "greatjagras");
    expect(jagras?.name).toBe("Great Jagras");
    expect(jagras?.species).toBe("Fanged Wyvern");
    expect(jagras?.items[0].name).toBe("Great Jagras Scale");
    expect(jagras?.description).not.toMatch(/[一-鿿]/);
  });
});
