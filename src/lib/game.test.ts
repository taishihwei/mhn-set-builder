import { describe, expect, it } from "vitest";
import fs from "node:fs";
import {
  armorGradeOf,
  computeStats,
  currentSkillLevel,
  decodeBuild,
  emptyBuild,
  encodeBuild,
  indexData,
  optimizeSkillBuilds,
  packBuild,
  skillLevelText,
  unpackBuild,
  weaponGradeOf,
} from "./game";
import { canSelectStyle, styleName, WEAPON_STYLES } from "./styles";
import type { ArmorPiece, Build, GameData, Skill, Weapon } from "../types";

function skill(id: string, name: string, category: string, max: number): Skill {
  return {
    id,
    name,
    category,
    max,
    levels: Array.from({ length: max }, (_, i) => ({
      lv: i + 1,
      desc: `${name} Lv${i + 1}`,
      effect: [i + 1],
    })),
  };
}

const PARTS = ["HEAD", "CHEST", "ARMS", "TORSO", "LEGS"] as const;

function armorPiece(part: string, variant: "atk" | "def"): ArmorPiece {
  return {
    id: `${part}_${variant.toUpperCase()}`,
    name: `${part} ${variant}`,
    part,
    series: "TEST",
    seriesName: "測試系列",
    image: "",
    grades: [
      {
        g: 10,
        def: [50, 55, 60, 65, 70],
        slots: 1,
        skills: variant === "atk" ? [["ATTACK_BOOST", 1]] : [["DEFENSE_BOOST", 2]],
      },
    ],
  };
}

const weapon: Weapon = {
  id: "TEST_GREATSWORD",
  name: "測試大劍",
  type: "GREAT_SWORD",
  element: "FIRE",
  series: "TEST",
  seriesName: "測試系列",
  image: "",
  grades: [
    {
      g: 5,
      name: "測試大劍 5",
      levels: [
        [100, 50, 0],
        [110, 55, 0],
        [120, 60, 5],
        [130, 65, 5],
        [140, 70, 10],
      ],
      skills: [["CRITICAL_EYE", 1]],
      sp: ["SP", 1],
    },
    {
      g: 10,
      name: "測試大劍 10",
      levels: [
        [200, 100, 10],
        [220, 110, 10],
        [240, 120, 15],
        [260, 130, 15],
        [280, 140, 20],
      ],
      skills: [
        ["CRITICAL_EYE", 2],
        ["UNKNOWN_SKILL", 3],
      ],
      sp: ["SP", 2],
    },
  ],
};

function makeData(): GameData {
  return {
    meta: { generatedAt: "2026-01-01", source: "test", counts: {} },
    elements: {
      NO_ELEMENT: { name: "無屬性", short: "無", color: "#000" },
      FIRE: { name: "火屬性", short: "火", color: "#f00" },
      WATER: { name: "水屬性", short: "水", color: "#00f" },
      THUNDER: { name: "雷屬性", short: "雷", color: "#ff0" },
      ICE: { name: "冰屬性", short: "冰", color: "#0ff" },
      DRAGON: { name: "龍屬性", short: "龍", color: "#f0f" },
      POISON: { name: "毒屬性", short: "毒", color: "#a0f" },
      PARALYSIS: { name: "麻痺屬性", short: "麻", color: "#fa0" },
      SLEEP: { name: "睡眠屬性", short: "眠", color: "#00a" },
      BLAST: { name: "爆破屬性", short: "爆", color: "#f80" },
    },
    skillCategories: [
      { id: "ATTACK_BOOST", name: "攻擊" },
      { id: "DEFENCE_BOOST", name: "防禦・耐性" },
    ],
    armorParts: PARTS.map((part) => ({ id: part, name: part })),
    weaponTypes: [{ id: "GREAT_SWORD", name: "大劍", sp: "真・蓄力斬" }],
    skills: [
      skill("ATTACK_BOOST", "攻擊", "ATTACK_BOOST", 5),
      skill("CRITICAL_EYE", "看破", "ATTACK_BOOST", 5),
      skill("DEFENSE_BOOST", "防禦", "DEFENCE_BOOST", 5),
    ],
    armor: PARTS.flatMap((part) => [armorPiece(part, "atk"), armorPiece(part, "def")]),
    weapons: [weapon],
    monsters: [],
    driftstones: [
      {
        id: "STONE_A",
        name: "測試漂流石",
        points: 1,
        image: "",
        skills: [["ATTACK_BOOST", 1, 100]],
      },
    ],
  };
}

function fullBuild(): Build {
  return {
    name: "測試配裝",
    weapon: { id: "TEST_GREATSWORD", grade: 10, level: 5 },
    armor: Object.fromEntries(
      PARTS.map((part) => [
        part,
        { id: `${part}_ATK`, grade: 10, level: 5, drifts: part === "HEAD" ? ["CRITICAL_EYE"] : [] },
      ]),
    ),
    target: null,
  };
}

describe("grade lookup", () => {
  it("returns the requested grade", () => {
    expect(weaponGradeOf(weapon, 5).g).toBe(5);
    expect(armorGradeOf(armorPiece("HEAD", "atk"), 10).g).toBe(10);
  });

  it("falls back to the highest grade for unknown grades", () => {
    expect(weaponGradeOf(weapon, 99).g).toBe(10);
    expect(armorGradeOf(armorPiece("HEAD", "atk"), 1).g).toBe(10);
  });
});

describe("computeStats", () => {
  it("sums defense and reads weapon stats at the selected level", () => {
    const stats = computeStats(makeData(), fullBuild());
    expect(stats.defense).toBe(5 * 70);
    expect(stats.attack).toBe(280);
    expect(stats.element).toBe("FIRE");
    expect(stats.elementAttack).toBe(140);
    expect(stats.critical).toBe(20);
    expect(stats.sp).toEqual({ name: "真・蓄力斬", level: 2 });
  });

  it("totals skills from weapon, armor and drifts, ignoring unknown skills", () => {
    const stats = computeStats(makeData(), fullBuild());
    const byId = Object.fromEntries(stats.skills.map((total) => [total.skill.id, total]));
    expect(byId.ATTACK_BOOST.level).toBe(5);
    // weapon Lv2 + one drift
    expect(byId.CRITICAL_EYE.level).toBe(3);
    expect(byId.CRITICAL_EYE.driftLevel).toBe(1);
    expect(byId.ATTACK_BOOST.driftLevel).toBe(0);
    expect(byId.CRITICAL_EYE.sources).toContain("HEAD atk（漂移）");
    expect(byId.UNKNOWN_SKILL).toBeUndefined();
  });

  it("returns zeroes for an empty build", () => {
    const stats = computeStats(makeData(), emptyBuild());
    expect(stats.defense).toBe(0);
    expect(stats.attack).toBe(0);
    expect(stats.element).toBe("NO_ELEMENT");
    expect(stats.sp).toBeNull();
    expect(stats.skills).toEqual([]);
  });

  it("ignores selections that no longer exist in the data", () => {
    const build = fullBuild();
    build.weapon = { id: "REMOVED_WEAPON", grade: 10, level: 5 };
    build.armor.HEAD = { id: "REMOVED_HEAD", grade: 10, level: 5, drifts: [] };
    const stats = computeStats(makeData(), build);
    expect(stats.weapon).toBeNull();
    expect(stats.attack).toBe(0);
    expect(stats.defense).toBe(4 * 70);
  });
});

describe("skill level helpers", () => {
  it("caps displayed and effective level at the skill maximum", () => {
    const total = { skill: skill("ATTACK_BOOST", "攻擊", "ATTACK_BOOST", 5), level: 8, driftLevel: 0, sources: [] };
    expect(skillLevelText(total)).toBe("5/5");
    expect(currentSkillLevel(total).lv).toBe(5);
  });
});

describe("build sharing", () => {
  it("round-trips through pack/unpack", () => {
    const build = fullBuild();
    build.target = "rathalos";
    expect(unpackBuild(packBuild(build))).toEqual(build);
  });

  it("round-trips through encode/decode, including non-ASCII names", () => {
    const build = fullBuild();
    expect(decodeBuild(encodeBuild(build))).toEqual(build);
  });

  it("returns null for invalid share codes", () => {
    expect(decodeBuild("!!!not-a-build!!!")).toBeNull();
    expect(decodeBuild("")).toBeNull();
  });
});

describe("optimizeSkillBuilds", () => {
  const data = makeData();

  it("returns nothing without targets", () => {
    expect(optimizeSkillBuilds(data, [], { includeWeaponSkills: false, includeDrifts: false })).toEqual([]);
  });

  it("requires a fixed weapon when weapon skills are included", () => {
    expect(
      optimizeSkillBuilds(data, [{ id: "ATTACK_BOOST", level: 5 }], {
        includeWeaponSkills: true,
        includeDrifts: false,
      }),
    ).toEqual([]);
  });

  it("finds a full-completion armor set for a reachable target", () => {
    const results = optimizeSkillBuilds(data, [{ id: "ATTACK_BOOST", level: 5 }], {
      includeWeaponSkills: false,
      includeDrifts: false,
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(5);
    expect(results[0].completion).toBe(1);
    expect(results[0].achieved.ATTACK_BOOST).toBe(5);
    // every part is filled
    expect(PARTS.every((part) => results[0].build.armor[part] !== null)).toBe(true);
  });

  it("uses drift slots to close the gap to the target", () => {
    // ATTACK_BOOST 5 + DEFENSE_BOOST 10 cannot both come from armor alone
    // (each part offers one or the other); drifting ATTACK_BOOST into the
    // defense set's five slots closes the gap.
    const targets = [
      { id: "ATTACK_BOOST", level: 5 },
      { id: "DEFENSE_BOOST", level: 10 },
    ];
    const withoutDrifts = optimizeSkillBuilds(data, targets, {
      includeWeaponSkills: false,
      includeDrifts: false,
    });
    expect(withoutDrifts[0].completion).toBeLessThan(1);

    const withDrifts = optimizeSkillBuilds(data, targets, {
      includeWeaponSkills: false,
      includeDrifts: true,
    });
    expect(withDrifts[0].completion).toBe(1);
    const drifted = PARTS.flatMap((part) => withDrifts[0].build.armor[part]?.drifts ?? []);
    expect(drifted).toContain("ATTACK_BOOST");
  });

  it("keeps the fixed weapon and counts its skills", () => {
    const results = optimizeSkillBuilds(
      data,
      [{ id: "CRITICAL_EYE", level: 2 }],
      { includeWeaponSkills: true, includeDrifts: false },
      null,
      { id: "TEST_GREATSWORD", grade: 10, level: 5 },
    );
    expect(results[0].completion).toBe(1);
    expect(results[0].build.weapon?.id).toBe("TEST_GREATSWORD");
  });

  it("returns unique combinations sorted by completion", () => {
    const results = optimizeSkillBuilds(data, [{ id: "DEFENSE_BOOST", level: 5 }], {
      includeWeaponSkills: false,
      includeDrifts: false,
    });
    const completions = results.map((result) => result.completion);
    expect(completions).toEqual([...completions].sort((a, b) => b - a));
    const keys = results.map((result) => PARTS.map((part) => result.build.armor[part]?.id).join(","));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("indexData", () => {
  it("indexes every collection by id", () => {
    const data = makeData();
    const index = indexData(data);
    expect(index.skills.get("ATTACK_BOOST")?.name).toBe("攻擊");
    expect(index.weapons.get("TEST_GREATSWORD")).toBe(weapon);
    expect(index.armor.size).toBe(data.armor.length);
  });
});

describe("bundled game data integrity", () => {
  const data = JSON.parse(fs.readFileSync("public/data/game.json", "utf8")) as GameData;

  it("meta counts match the actual collections", () => {
    expect(data.meta.counts).toEqual({
      skills: data.skills.length,
      armor: data.armor.length,
      weapons: data.weapons.length,
      monsters: data.monsters.length,
      driftstones: data.driftstones.length,
    });
  });

  it("mysterious driftstone X lists featured skills with unpublished weights", () => {
    const stone = data.driftstones.find((entry) => entry.id === "MYSTERIOUS_X");
    expect(stone?.weightUnknown).toBe(true);
    expect(stone?.skills.map(([id]) => id)).toEqual([
      "RONDO_OF_STRIKE",
      "GUARD_REFLECT",
      "FIGHTING_SPIRIT",
    ]);
    expect(stone?.skills.every(([, , weight]) => weight === 0)).toBe(true);
  });

  it("skill descriptions carry the effect only, no provenance notes", () => {
    // Regression guard (2027-01-01): notes like
    // 「（神秘漂流石【X】限定技能，官方攻略站尚未收錄，手動補入）」
    // must not re-enter user-facing skill text via a data update.
    const banned = ["手動補入", "尚未收錄", "官方攻略站尚未", "限定技能，官方"];
    const fromBundled = data.skills.flatMap((entry) =>
      entry.levels.map((level) => level.desc),
    );
    const eventGear = JSON.parse(
      fs.readFileSync("scripts/event_gear.json", "utf8"),
    ) as { skills?: { levels?: { desc?: string }[] }[] };
    const fromSource = (eventGear.skills ?? []).flatMap((entry) =>
      (entry.levels ?? []).map((level) => level.desc ?? ""),
    );
    const offenders = [...fromBundled, ...fromSource].filter((desc) =>
      banned.some((phrase) => desc.includes(phrase)),
    );
    expect(offenders).toEqual([]);
  });

  it("mysterious driftstones A-W list official featured skills with unpublished weights", () => {
    const mysterious = data.driftstones.filter((entry) => entry.weightUnknown);
    expect(mysterious.map((entry) => entry.id)).toEqual(
      Array.from({ length: 24 }, (_, index) => `MYSTERIOUS_${String.fromCharCode(65 + index)}`),
    );
    expect(
      mysterious.every((entry) => entry.skills.length >= 2 && entry.skills.every(([, , weight]) => weight === 0)),
    ).toBe(true);
    const stoneO = data.driftstones.find((entry) => entry.id === "MYSTERIOUS_O");
    expect(stoneO?.skills.map(([id]) => id)).toEqual(["MORPH_BOOST", "BURST", "CRITICAL_BOOST"]);
  });

  it("every weapon and armor piece carries a chronological series order", () => {
    expect(data.weapons.every((entry) => typeof entry.seriesOrder === "number" && entry.seriesOrder > 0)).toBe(true);
    expect(data.armor.every((entry) => typeof entry.seriesOrder === "number" && entry.seriesOrder > 0)).toBe(true);
    const ore = data.weapons.find((entry) => entry.id === "ORE_SWORDSHIELD");
    const carnival2026 = data.weapons.find((entry) => entry.id === "EVENT_CARNIVAL2026_SWORD_SHIELD");
    expect(ore?.seriesOrder).toBeLessThan(carnival2026?.seriesOrder ?? 0);
  });

  it("weapon and armor ids are unique", () => {
    expect(new Set(data.weapons.map((entry) => entry.id)).size).toBe(data.weapons.length);
    expect(new Set(data.armor.map((entry) => entry.id)).size).toBe(data.armor.length);
  });

  it("every referenced skill exists", () => {
    const skillIds = new Set(data.skills.map((entry) => entry.id));
    const referenced = [
      ...data.armor.flatMap((piece) => piece.grades.flatMap((grade) => grade.skills.map(([id]) => id))),
      ...data.weapons.flatMap((entry) => entry.grades.flatMap((grade) => grade.skills.map(([id]) => id))),
    ];
    expect(referenced.filter((id) => !skillIds.has(id))).toEqual([]);
  });

  it("includes event gear merged from GameWith data", () => {
    const eventWeapons = data.weapons.filter(
      (entry) => entry.id.startsWith("EVENT_") || entry.id.startsWith("HOPE_"),
    );
    const eventArmor = data.armor.filter((entry) => entry.id.startsWith("EVENT_"));
    expect(eventWeapons).toHaveLength(52);
    expect(eventArmor).toHaveLength(25);
    // Every event weapon reaches G10 except none; armor may cap lower
    // (e.g. 新年快樂眼鏡2024 caps at G4).
    expect(eventWeapons.every((entry) => entry.grades[entry.grades.length - 1]?.g === 10)).toBe(true);
    expect(eventArmor.every((entry) => entry.grades.length > 0)).toBe(true);
    const skull = data.weapons.find((entry) => entry.id === "EVENT_SKULL_WHISTLE");
    expect(skull?.name).toBe("骸骨之笛");
    expect(skull?.grades[skull.grades.length - 1]?.levels[4]).toEqual([1912, 417, 0]);
    expect(data.weapons.some((entry) => entry.name.includes("MrBeast"))).toBe(false);
  });

  it("round-trips a share code containing an event weapon", () => {
    const build = fullBuild();
    build.weapon = { id: "EVENT_SKULL_WHISTLE", grade: 10, level: 5, style: "echo-attack" };
    build.armor.HEAD = { id: "EVENT_JACK_O_HEAD", grade: 10, level: 5, drifts: [] };
    const decoded = decodeBuild(encodeBuild(build));
    expect(decoded?.weapon?.id).toBe("EVENT_SKULL_WHISTLE");
    expect(decoded?.armor.HEAD?.id).toBe("EVENT_JACK_O_HEAD");
  });

  it("keeps weapon spec fields from the data pipeline", () => {
    const glaives = data.weapons.filter((entry) => entry.type === "INSECT_GLAIVE");
    expect(glaives.length).toBeGreaterThan(0);
    expect(glaives.every((entry) => entry.insectGlaiveSpec)).toBe(true);
    expect(data.weapons.some((entry) => entry.customizationSpec?.styleSelectable)).toBe(true);
  });
});

describe("weapon styles", () => {
  it("round-trips the selected style through share codes", () => {
    const build = fullBuild();
    build.weapon = { ...build.weapon!, style: "rage-slash" };
    expect(decodeBuild(encodeBuild(build))?.weapon?.style).toBe("rage-slash");
  });

  it("decodes old share codes without a style", () => {
    const build = fullBuild();
    const packed = packBuild(build);
    expect(packed.w).toHaveLength(3);
    expect(unpackBuild(packed).weapon?.style).toBeUndefined();
  });

  it("optimizer keeps the fixed weapon's style", () => {
    const results = optimizeSkillBuilds(
      makeData(),
      [{ id: "CRITICAL_EYE", level: 2 }],
      { includeWeaponSkills: true, includeDrifts: false },
      null,
      { id: "TEST_GREATSWORD", grade: 10, level: 5, style: "surge-slash" },
    );
    expect(results[0].build.weapon?.style).toBe("surge-slash");
  });

  it("optimizer drops a style that belongs to another weapon type", () => {
    const results = optimizeSkillBuilds(
      makeData(),
      [{ id: "CRITICAL_EYE", level: 2 }],
      { includeWeaponSkills: true, includeDrifts: false },
      null,
      { id: "TEST_GREATSWORD", grade: 10, level: 5, style: "kinsect-slash" },
    );
    expect(results[0].build.weapon?.style).toBeNull();
  });
});

describe("style table", () => {
  it("has two styles for every weapon type in the bundled data", () => {
    const data = JSON.parse(fs.readFileSync("public/data/game.json", "utf8")) as GameData;
    for (const type of data.weaponTypes) {
      expect(WEAPON_STYLES[type.id], type.id).toHaveLength(2);
    }
    expect(Object.keys(WEAPON_STYLES)).toHaveLength(data.weaponTypes.length);
  });

  it("style ids are unique within a weapon type", () => {
    for (const styles of Object.values(WEAPON_STYLES)) {
      expect(new Set(styles.map((style) => style.id)).size).toBe(styles.length);
    }
  });

  it("canSelectStyle requires styleSelectable and grade 8+", () => {
    const selectable: Weapon = { ...weapon, customizationSpec: { customizable: true, styleSelectable: true } };
    expect(canSelectStyle(selectable, 8)).toBe(true);
    expect(canSelectStyle(selectable, 7)).toBe(false);
    expect(canSelectStyle(weapon, 10)).toBe(false);
  });

  it("styleName resolves known ids and rejects unknown ones", () => {
    expect(styleName("LONG_SWORD", "spirit-reckoning")).toBe("氣刃無雙斬");
    expect(styleName("LONG_SWORD", "kinsect-slash")).toBeNull();
    expect(styleName("LONG_SWORD", null)).toBeNull();
  });
});
