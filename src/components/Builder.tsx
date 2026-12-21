import { useState } from "react";
import ManualBuild from "./ManualBuild";
import SkillSearch from "./SkillSearch";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onChange: (build: Build) => void;
  notify: (message: string) => void;
}

export default function Builder({ data, build, onChange, notify }: Props) {
  const [mode, setMode] = useState<"search" | "manual">("search");

  const applyResult = (applied: Build) => {
    onChange(applied);
    setMode("manual");
    notify("已套用這組配裝，可手動調整");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <div className="page-intro">
        <h1>配裝模擬</h1>
        <p>設定技能搜尋最佳五部位組合，或套用結果後逐件手動調整。</p>
      </div>

      <div className="builder-mode-tabs" role="tablist" aria-label="配裝模式">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "search"}
          className={mode === "search" ? "on" : ""}
          onClick={() => setMode("search")}
        >
          技能搜尋
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          className={mode === "manual" ? "on" : ""}
          onClick={() => setMode("manual")}
        >
          手動配裝
        </button>
      </div>

      <div hidden={mode !== "search"}>
        <SkillSearch data={data} build={build} onApply={applyResult} onChange={onChange} />
      </div>
      {mode === "manual" && <ManualBuild data={data} build={build} onChange={onChange} notify={notify} />}
    </div>
  );
}
