import { describe, expect, it } from "vitest";
import { parseEntityParam, pinFirst } from "./deepLink";

describe("parseEntityParam", () => {
  const skillIds = ["ATTACK_BOOST", "FIGHTING_SPIRIT"];
  const stoneIds = ["MYSTERIOUS_X", "RED_1"];

  it("returns a valid skill id", () => {
    expect(parseEntityParam("?view=skills&skill=ATTACK_BOOST", "skill", skillIds)).toBe(
      "ATTACK_BOOST",
    );
  });

  it("returns a valid stone id alongside lang", () => {
    expect(
      parseEntityParam("?view=driftstones&stone=MYSTERIOUS_X&lang=ja", "stone", stoneIds),
    ).toBe("MYSTERIOUS_X");
  });

  it("ignores unknown, empty and missing ids", () => {
    expect(parseEntityParam("?view=skills&skill=NOPE", "skill", skillIds)).toBeNull();
    expect(parseEntityParam("?view=skills&skill=", "skill", skillIds)).toBeNull();
    expect(parseEntityParam("?view=skills", "skill", skillIds)).toBeNull();
    expect(parseEntityParam("", "stone", stoneIds)).toBeNull();
  });

  it("is case-sensitive, matching the data ids", () => {
    expect(parseEntityParam("?skill=attack_boost", "skill", skillIds)).toBeNull();
  });
});

describe("pinFirst", () => {
  const items = [{ id: "A" }, { id: "B" }, { id: "C" }];

  it("moves the pinned item to the front, keeping the rest in order", () => {
    expect(pinFirst(items, "C").map((i) => i.id)).toEqual(["C", "A", "B"]);
  });

  it("leaves the list untouched without a pin or when already first", () => {
    expect(pinFirst(items, null)).toBe(items);
    expect(pinFirst(items, "A")).toBe(items);
    expect(pinFirst(items, "ZZZ")).toBe(items);
  });
});
