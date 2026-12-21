import SkillSearch from "./SkillSearch";
import type { SharedSearch } from "../lib/game";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  build: Build;
  initialSearch: SharedSearch | null;
  onChange: (build: Build) => void;
  onSearchChange: (search: SharedSearch) => void;
  notify: (message: string) => void;
}

export default function Builder({ data, build, initialSearch, onChange, onSearchChange, notify }: Props) {
  return (
    <div>
      <div className="page-intro">
        <h1>配裝模擬</h1>
        <p>在技能搜尋區設定技能與武器，搜尋最佳五部位防具組合。</p>
      </div>

      <SkillSearch
        data={data}
        build={build}
        initialSearch={initialSearch}
        onChange={onChange}
        onSearchChange={onSearchChange}
        notify={notify}
      />

    </div>
  );
}
