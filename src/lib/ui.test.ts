import { describe, expect, it } from "vitest";
import { compareReleaseOrder, monsterForSeries, monsterSearchText, seriesIcon } from "./ui";
import type { Monster } from "../types";

describe("compareReleaseOrder", () => {
  it("sorts earliest series first and keeps ties stable", () => {
    const items = [
      { id: "carnival2026", seriesOrder: 106 },
      { id: "ore", seriesOrder: 1 },
      { id: "rathalos-a", seriesOrder: 9 },
      { id: "rathalos-b", seriesOrder: 9 },
      { id: "hope", seriesOrder: 67 },
    ];
    expect([...items].sort(compareReleaseOrder).map((item) => item.id)).toEqual([
      "ore",
      "rathalos-a",
      "rathalos-b",
      "hope",
      "carnival2026",
    ]);
  });

  it("puts items without an order last", () => {
    const items = [{ id: "unknown" }, { id: "ore", seriesOrder: 1 }];
    expect([...items].sort(compareReleaseOrder).map((item) => item.id)).toEqual(["ore", "unknown"]);
  });
});

describe("monsterForSeries / seriesIcon", () => {
  const rathalos = { id: "rathalos", name: "火龍", aliases: "Rathalos リオレウス", icon: "rathalos.png" } as Monster;
  const monsters = new Map([[rathalos.id, rathalos]]);

  it("maps a series id to its monster", () => {
    expect(monsterForSeries(monsters, "SERIES_RATHALOS")).toBe(rathalos);
    expect(seriesIcon(monsters, "SERIES_RATHALOS", "armor.png")).toBe("rathalos.png");
  });

  it("exposes the monster name and aliases for equipment search", () => {
    expect(monsterSearchText(monsters, "SERIES_RATHALOS")).toContain("火龍");
    expect(monsterSearchText(monsters, "SERIES_RATHALOS")).toContain("rathalos");
    expect(monsterSearchText(monsters, "EVENT_CARNIVAL_2026")).toBe("");
  });

  it("falls back to the equipment image for non-monster series", () => {
    expect(monsterForSeries(monsters, "EVENT_CARNIVAL_2026")).toBeNull();
    expect(seriesIcon(monsters, "EVENT_CARNIVAL_2026", "armor.png")).toBe("armor.png");
  });
});
