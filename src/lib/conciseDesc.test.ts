import { describe, expect, it } from "vitest";
import { conciseActionDesc } from "./conciseDesc";

describe("conciseActionDesc", () => {
  it("keeps short descriptions untouched", () => {
    expect(conciseActionDesc("操作方法：點擊", "zh")).toBe("操作方法：點擊");
  });

  it("keeps the operation line and first key sentence", () => {
    const desc =
      "操作方法：積滿SP計量表後點擊SP技能按鈕。\n在突刺釋放後跳到空中向下劈砍造成巨大傷害。當氣刃兜割擊中後，練氣計量表會在一定時間內自動累積。後續還有更多說明文字。";
    const out = conciseActionDesc(desc, "zh");
    expect(out).toContain("操作方法：積滿SP計量表後點擊SP技能按鈕。");
    expect(out).toContain("造成巨大傷害");
    expect(out).not.toContain("後續還有更多");
    expect(out.length).toBeLessThan(desc.length);
  });

  it("drops tables and examples after the opening sentences", () => {
    const desc = "長按▶︎向下滑動，以及強化狀態下的點擊連擊最後階段會變為「覺蟲擊」。\n將消耗所有累積的萃取液，朝魔物釋放經過強化的獵蟲，並依累積量強化至第3階段。\n各性能類型在各階段所需要的萃取液量\n性能類型\n耐力\n0\n1~5\n6~7\n8（強化狀態）";
    const out = conciseActionDesc(desc, "zh");
    expect(out).toContain("覺蟲擊");
    expect(out).not.toContain("性能類型");
  });

  it("caps English summaries at a longer limit", () => {
    const desc = `Controls: Tap the SP button. ${"This attack deals heavy damage to the monster. ".repeat(8)}`;
    const out = conciseActionDesc(desc, "en");
    expect(out).toContain("Controls: Tap the SP button.");
    expect(out.length).toBeLessThan(260);
  });
});
