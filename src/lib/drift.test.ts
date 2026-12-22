import { describe, expect, it } from "vitest";
import {
  attemptsForConfidence,
  cumulativeProbability,
  expectedAttempts,
  formatAttempts,
  formatPercent,
  stoneTotalWeight,
  targetProbability,
} from "./drift";
import type { Driftstone } from "../types";

const colored: Driftstone = {
  id: "10",
  name: "漂流石【白】",
  points: 1,
  image: "",
  skills: [
    ["FIGHTING_SPIRIT", 1, 30000],
    ["ATTACK_BOOST", 1, 34000],
    ["GUARD", 1, 50000],
    ["FILLER", 1, 886000],
  ],
};

const pure: Driftstone = {
  id: "71",
  name: "漂流純石【鬥氣活性】",
  points: 1,
  image: "",
  skills: [["FIGHTING_SPIRIT", 1, 10000]],
};

describe("driftstone probability", () => {
  it("sums weights over the stone total", () => {
    expect(stoneTotalWeight(colored)).toBe(1000000);
    expect(targetProbability(colored, ["FIGHTING_SPIRIT"])).toBeCloseTo(0.03);
    expect(targetProbability(colored, ["ATTACK_BOOST"])).toBeCloseTo(0.034);
  });

  it("adds up multiple target skills in the same stone", () => {
    expect(targetProbability(colored, ["FIGHTING_SPIRIT", "GUARD"])).toBeCloseTo(0.08);
  });

  it("is 1 for a pure stone and 0 when the skill is absent", () => {
    expect(targetProbability(pure, ["FIGHTING_SPIRIT"])).toBe(1);
    expect(targetProbability(colored, ["CRITICAL_EYE"])).toBe(0);
    expect(targetProbability(colored, [])).toBe(0);
  });
});

describe("expected value helpers", () => {
  it("computes expected attempts", () => {
    expect(expectedAttempts(0.03)).toBeCloseTo(33.333, 2);
    expect(expectedAttempts(1)).toBe(1);
    expect(expectedAttempts(0)).toBeNull();
  });

  it("computes cumulative probability over attempts", () => {
    expect(cumulativeProbability(0.03, 10)).toBeCloseTo(0.2626, 3);
    expect(cumulativeProbability(0.03, 0)).toBe(0);
    expect(cumulativeProbability(1, 1)).toBe(1);
    expect(cumulativeProbability(0, 100)).toBe(0);
  });

  it("computes attempts needed for a confidence level", () => {
    expect(attemptsForConfidence(0.03, 0.95)).toBe(99);
    expect(attemptsForConfidence(0.03, 0.5)).toBe(23);
    expect(attemptsForConfidence(1, 0.95)).toBe(1);
    expect(attemptsForConfidence(0, 0.95)).toBeNull();
  });
});

describe("formatting", () => {
  it("formats percents without trailing zeros", () => {
    expect(formatPercent(1)).toBe("100%");
    expect(formatPercent(0.03)).toBe("3%");
    expect(formatPercent(0.0315)).toBe("3.15%");
    expect(formatPercent(0.034)).toBe("3.4%");
    expect(formatPercent(0.2626)).toBe("26.3%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("formats attempt counts", () => {
    expect(formatAttempts(33.333)).toBe("33.3");
    expect(formatAttempts(20)).toBe("20");
    expect(formatAttempts(1)).toBe("1");
  });
});
