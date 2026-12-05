import { useMemo, useState } from "react";
import { optimizeSkillBuilds } from "../lib/game";
import type { Build, GameData, SkillSearchOptions, SkillSearchResult, SkillSearchTarget } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onApply: (build: Build) => void;
}

export default function SkillSearch({ data, build, onApply }: Props) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SkillSearchOptions>({ includeWeaponSkills: true, includeDrifts: true });
  const [results, setResults] = useState<SkillSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const skills = useMemo(
    () => data.skills.filter((skill) => skill.name.toLowerCase().includes(query.trim().toLowerCase())),
    [data.skills, query],
  );
  const targets = Object.entries(selected).map(([id, level]) => ({ id, level } satisfies SkillSearchTarget));

  const toggleSkill = (id: string, max: number) => {
    setSelected((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = max;
      return next;
    });
  };

  const search = () => {
    if (!targets.length) return;
    setSearching(true);
    window.setTimeout(() => {
      setResults(optimizeSkillBuilds(data, targets, options, build.target));
      setSearching(false);
    }, 20);
  };

  const skillName = (id: string) => data.skills.find((skill) => skill.id === id)?.name ?? id;
  const buildSummary = (result: SkillSearchResult) => {
    const weapon = result.build.weapon ? data.weapons.find((entry) => entry.id === result.build.weapon?.id)?.name : "不納入武器技能";
    const armor = Object.values(result.build.armor)
      .filter(Boolean)
      .map((selection) => data.armor.find((piece) => piece.id === selection?.id)?.name)
      .filter(Boolean)
      .join("／");
    return `${weapon}・${armor}`;
  };

  return (
    <section className="skill-search panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">BUILD SEARCH</span>
          <h2>技能配裝搜尋</h2>
          <p>選擇複數技能後，搜尋器會以技能達成比例找出 5 組最佳組合。</p>
        </div>
        <span className="search-count">已選 {targets.length} 項</span>
      </div>

      <div className="search-options">
        <label className="check-label">
          <input
            type="checkbox"
            checked={options.includeWeaponSkills}
            onChange={(event) => setOptions({ ...options, includeWeaponSkills: event.target.checked })}
          />
          <span>包含武器技能</span>
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={options.includeDrifts}
            onChange={(event) => setOptions({ ...options, includeDrifts: event.target.checked })}
          />
          <span>包含漂流石技能</span>
        </label>
        <span className="search-note">選擇技能時預設目標為該技能最高等級</span>
      </div>

      <div className="skill-search-toolbar">
        <input
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋技能名稱…"
          aria-label="搜尋技能名稱"
        />
        <button className="btn btn-primary" type="button" onClick={search} disabled={!targets.length || searching}>
          {searching ? "搜尋中…" : "搜尋最佳配裝"}
        </button>
      </div>

      {targets.length > 0 && (
        <div className="selected-skills">
          {targets.map((target) => (
            <span className="selected-skill" key={target.id}>
              {skillName(target.id)}
              <select
                value={target.level}
                aria-label={`${skillName(target.id)}目標等級`}
                onChange={(event) => setSelected({ ...selected, [target.id]: Number(event.target.value) })}
              >
                {Array.from({ length: data.skills.find((skill) => skill.id === target.id)?.max ?? target.level }, (_, i) => i + 1).map(
                  (level) => (
                    <option key={level} value={level}>
                      Lv{level}
                    </option>
                  ),
                )}
              </select>
              <button type="button" onClick={() => toggleSkill(target.id, target.level)} aria-label={`移除${skillName(target.id)}`}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="skill-search-list">
        {skills.map((skill) => (
          <label className={`skill-option ${selected[skill.id] ? "selected" : ""}`} key={skill.id}>
            <input type="checkbox" checked={Boolean(selected[skill.id])} onChange={() => toggleSkill(skill.id, skill.max)} />
            <span>
              <strong>{skill.name}</strong>
              <small>{skill.category}・最高 Lv{skill.max}</small>
            </span>
          </label>
        ))}
      </div>

      {results.length > 0 && (
        <div className="search-results">
          <div className="results-heading">
            <h3>最佳配裝結果</h3>
            <span>完成率由高到低</span>
          </div>
          {results.map((result, index) => (
            <article className="search-result" key={`${index}-${result.completion}`}>
              <div className="result-rank">#{index + 1}</div>
              <div className="result-main">
                <div className="result-topline">
                  <strong>{Math.round(result.completion * 100)}%</strong>
                  <span>完成率</span>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => onApply(result.build)}>
                    套用此配裝
                  </button>
                </div>
                <div className="completion-track">
                  <i style={{ width: `${Math.round(result.completion * 100)}%` }} />
                </div>
                <p>{buildSummary(result)}</p>
                <div className="result-skills">
                  {targets.map((target) => (
                    <span className="chip skill" key={target.id}>
                      {skillName(target.id)} {Math.min(result.achieved[target.id] ?? 0, target.level)}/{target.level}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
