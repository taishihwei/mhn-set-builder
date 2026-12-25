import { describe, expect, it } from "vitest";
import gameJson from "../../public/data/game.json";
import type { GameData } from "../types";
import { parseOcrBuild } from "./ocrParse";

const data = gameJson as unknown as GameData;

// Transcribed from the mhnow.me card the user supplied, with one deliberate
// OCR typo (慘爪龍 misread as 修爪龍). Driftstones show colour only.
const MHNOW_ME = `
mhnow.me
萬聖節系列 G4·G8
強化持續 2
威合
修爪龍 G4·G6·G8
行雲流水 2
冰人魚龍 G5·G6·G8
蓄力儲備 1 蓄力大師 2
嵐龍 G6·G8
嵐龍的驟天 1 力量解放・境界 1
鎖定 1 攻擊活化 1
冰人魚龍 G5·G8
冰屬性攻擊強化・境界 1 蓄力儲備 2
天狗獸 G3·G5·G6
行雲流水 1 集中 2
蓄力大師 5
行雲流水 3
蓄力儲備 3
集中 3
強化持續 2
屹立不倒 1
評分 4215
`;

// Transcribed from the mhn.quest card the user supplied, with one deliberate
// OCR typo (千刃龍腳 misread as 千刀龍腳). Driftstone skills are written out.
const MHN_QUEST = `
mhn.quest
怨虎龍操蟲棍 G10
破壞王 1
碎龍頭 G8
鎖定 1 追擊【爆破】 2
● 累積狀態異常時威力UP
電龍身 G8
雷屬性攻擊強化・境界 1 絕對迴避【SP】 2
● 強化持續
迅龍手 G8
累積狀態異常時威力UP 3
● 累積狀態異常時威力UP
碎龍腰 G8
追擊【爆破】 2 爆破屬性強化 1
● 屹立不倒
千刀龍腳 G8
攻擊活化 1 鎖定 1 攻擊守勢 1
● 連擊
【SP】急襲突刺 Lv3
觸發機率 59%
累積狀態異常時威力UP 5
追擊【爆破】 4
鎖定 1
連擊 1
`;

describe("parseOcrBuild", () => {
  it("parses the mhnow.me series-name format", () => {
    const result = parseOcrBuild(MHNOW_ME, data);
    expect(result.slots.map((slot) => slot.chosenId)).toEqual([
      "EVENT_DESPAIR_VALNAROS",
      "ODOGARON_HEAD",
      "AURORA_SOMNACANTH_CHEST",
      "AMATSU_ARMS",
      "AURORA_SOMNACANTH_WAIST",
      "BISHATEN_LEGS",
    ]);
    expect(result.styleId).toBe("sacred-sheathe");
    // Unlock-threshold grade markers are guesses; driftstone skills are not
    // printed on this card format, so they stay empty with a warning.
    for (const slot of result.slots) expect(slot.gradeGuessed).toBe(true);
    for (const slot of result.slots.slice(1)) {
      expect(slot.driftSkillIds).toEqual([]);
      expect(slot.warnings).toContain("driftUnknown");
    }
  });

  it("parses the mhn.quest full-name format with driftstone skills", () => {
    const result = parseOcrBuild(MHN_QUEST, data);
    expect(result.slots.map((slot) => slot.chosenId)).toEqual([
      "MAGNAMALO_INSECTGLAIVE",
      "BRACHYDIOS_HEAD",
      "ASTALOS_CHEST",
      "NARGACUGA_ARMS",
      "BRACHYDIOS_WAIST",
      "SEREGIOS_LEGS",
    ]);
    expect(result.slots.map((slot) => slot.grade)).toEqual([10, 8, 8, 8, 8, 8]);
    for (const slot of result.slots) expect(slot.gradeGuessed).toBe(false);
    expect(result.slots.map((slot) => slot.driftSkillIds)).toEqual([
      [],
      ["BUILDUP_BOOST"],
      ["POWER_PROLONGER"],
      ["BUILDUP_BOOST"],
      ["HEAD_ON_FIGHT"],
      ["BURST"],
    ]);
    expect(result.styleId).toBeNull();
  });

  it("reports notFound instead of guessing on unrelated text", () => {
    const result = parseOcrBuild("今天天氣很好\n我們去狩獵吧", data);
    expect(result.slots.every((slot) => slot.chosenId === null)).toBe(true);
    expect(result.slots[0].warnings).toContain("notFound");
  });
});
