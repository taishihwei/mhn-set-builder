import SkillSearch from "./SkillSearch";
import type { Build, BuildShareSearch, GameData, ShareResult } from "../types";

interface Props {
  data: GameData;
  build: Build;
  sharedSearch: BuildShareSearch | null;
  onChange: (build: Build) => void;
  onSaveBuild: (build: Build) => void;
  onShareBuild: (build: Build, search: BuildShareSearch) => Promise<ShareResult>;
}

export default function Builder({ data, build, sharedSearch, onChange, onSaveBuild, onShareBuild }: Props) {
  return (
    <div>
      <div className="page-intro">
        <h1>配裝模擬</h1>
        <p>在技能搜尋區設定技能與武器，搜尋最佳五部位防具組合。</p>
      </div>

      <SkillSearch
        data={data}
        build={build}
        sharedSearch={sharedSearch}
        onApply={onChange}
        onChange={onChange}
        onSaveBuild={onSaveBuild}
        onShareBuild={onShareBuild}
      />

    </div>
  );
}
