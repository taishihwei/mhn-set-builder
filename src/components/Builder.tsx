import { useMemo } from "react";
import StatsPanel from "./StatsPanel";
import SkillSearch from "./SkillSearch";
import { computeStats, emptyBuild } from "../lib/game";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onChange: (build: Build) => void;
  onSave: (name: string) => void;
  onShare: () => void;
  onSaveBuild: (build: Build) => void;
  onShareBuild: (build: Build) => void;
}

export default function Builder({ data, build, onChange, onSave, onShare, onSaveBuild, onShareBuild }: Props) {
  const stats = useMemo(() => computeStats(data, build), [data, build]);

  return (
    <div>
      <div className="page-intro">
        <h1>配裝模擬</h1>
        <p>在技能搜尋區設定技能與武器，搜尋並套用最佳五部位防具組合。</p>
      </div>

      <SkillSearch
        data={data}
        build={build}
        onApply={onChange}
        onChange={onChange}
        onSaveBuild={onSaveBuild}
        onShareBuild={onShareBuild}
      />

      <div className="summary-only">
        <StatsPanel
          data={data}
          stats={stats}
          build={build}
          onName={(name) => onChange({ ...build, name })}
          onSave={onSave}
          onShare={onShare}
          onClear={() => onChange(emptyBuild())}
        />
      </div>
    </div>
  );
}
