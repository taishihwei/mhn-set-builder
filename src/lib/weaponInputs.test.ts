import { describe, expect, it } from "vitest";
import { parseActionInputs } from "./weaponInputs";

describe("parseActionInputs", () => {
  it("keeps the exact order of an explicit operation line", () => {
    expect(parseActionInputs("下斬", "操作方法：攻擊中▶向下滑動\n下斬之後還可以進行連擊。")).toEqual([
      { kind: "context", label: "攻擊中" },
      { kind: "swipe-down" },
    ]);
    expect(parseActionInputs("裝填", "操作方法：防禦(長按)▶向下滑動")).toEqual([
      { kind: "guard", label: "防禦(長按)" },
      { kind: "swipe-down" },
    ]);
  });

  it("reads charge stages and release from hold inputs", () => {
    expect(parseActionInputs("蓄力斬", "操作方法：長按(3個階段)依蓄力階段不同威力也會隨之提升。")).toEqual([
      { kind: "hold", stages: 3 },
    ]);
    expect(parseActionInputs("居合", "操作方法：長按▶長按解除")).toEqual([
      { kind: "hold", stages: undefined },
      { kind: "release" },
    ]);
  });

  it("maps SP button and repeated taps", () => {
    expect(parseActionInputs("SP技能", "操作方法：積滿SP計量表後點擊SP技能按鈕")).toEqual([{ kind: "sp" }]);
    expect(parseActionInputs("龍杭砲", "操作方法：點擊▶點擊▶點擊　(裝填龍杭砲時）").map((t) => t.kind)).toEqual([
      "tap",
      "tap",
      "tap",
    ]);
  });

  it("falls back to mention order in style descriptions", () => {
    expect(parseActionInputs("威合", "持續長按就會收刀。收刀時解除長按，就會衍生至追擊。").map((t) => t.kind)).toEqual([
      "hold",
      "release",
    ]);
    expect(parseActionInputs("曲射", "長按▶解除長按會施展曲射。").map((t) => t.kind)).toEqual(["hold", "release"]);
  });

  it("parses English and Japanese operation text", () => {
    expect(parseActionInputs("Downward Slash", "Controls: While attacking ▶ Swipe down").map((t) => t.kind)).toEqual([
      "context",
      "swipe-down",
    ]);
    expect(parseActionInputs("溜め斬り", "操作方法：長押し（3段階）")).toEqual([{ kind: "hold", stages: 3 }]);
  });

  it("covers core derivation actions via curated prerequisites", () => {
    expect(parseActionInputs("精準突擊連擊", "後墊步後會自動衍生至飛身躍入斬。").map((t) => t.kind)).toEqual([
      "evade",
      "context",
    ]);
    expect(parseActionInputs("氣刃無雙斬", "發動時，練氣計量表會減少一定量。").length).toBeGreaterThan(0);
    expect(parseActionInputs("傾斜您的智慧型手機", "傾斜手機即可瞄準。")).toEqual([
      { kind: "context", label: "傾斜手機" },
    ]);
    // Explicit operation lines still win over name-based curation.
    expect(parseActionInputs("裝填", "操作方法：防禦(長按)▶向下滑動").map((t) => t.kind)).toEqual([
      "guard",
      "swipe-down",
    ]);
  });

  it("returns nothing for purely explanatory entries", () => {
    expect(parseActionInputs("練氣計量表", "攻擊命中時會積累，達到一定數量時變成紅色。")).toEqual([]);
  });
});
