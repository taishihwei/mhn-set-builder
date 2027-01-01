import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface GuideAction { name: string; desc: string }
interface GuideSection { intro: string; actions: GuideAction[]; tips: string[] }
type GuideData = Record<string, Record<string, Record<string, GuideSection>>>;

const data = JSON.parse(
  readFileSync(new URL("../../public/data/weapon-guide.json", import.meta.url), "utf8"),
) as GuideData;

function allTexts(): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  for (const [weapon, locales] of Object.entries(data))
    for (const [locale, tabs] of Object.entries(locales))
      for (const [tab, section] of Object.entries(tabs)) {
        out.push({ where: `${weapon}/${locale}/${tab}/intro`, text: section.intro });
        for (const action of section.actions)
          out.push({ where: `${weapon}/${locale}/${tab}/${action.name}`, text: action.desc });
      }
  return out;
}

describe("weapon guide text formatting", () => {
  it("has no flattened table cells (numeric-only lines)", () => {
    const bad = allTexts().filter(({ text }) =>
      text.split("\n").some((line) => /^[\d~–-]+$/.test(line.trim())),
    );
    expect(bad.map((entry) => entry.where)).toEqual([]);
  });

  it("renders tables with consistent column counts", () => {
    for (const { where, text } of allTexts()) {
      const rows = text.split("\n").filter((line) => line.trim().startsWith("|"));
      if (!rows.length) continue;
      const counts = new Set(rows.map((row) => row.split("|").filter((cell) => cell.trim()).length));
      expect(counts.size, where).toBe(1);
    }
  });
});
