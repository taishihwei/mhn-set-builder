import { useMemo, useState } from "react";
import { armorGradeOf, computeStats, optimizeSkillBuilds, PARTS, weaponGradeOf } from "../lib/game";
import WeaponPicker from "./WeaponPicker";
import { elementStyle, thumb } from "../lib/ui";
import type { Build, GameData, SkillSearchOptions, SkillSearchResult, SkillSearchTarget } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onApply: (build: Build) => void;
  onChange: (build: Build) => void;
  onSaveBuild: (build: Build) => void;
  onShareBuild: (build: Build) => void;
}

export default function SkillSearch({ data, build, onChange, onSaveBuild, onShareBuild }: Props) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SkillSearchOptions>({ includeWeaponSkills: false, includeDrifts: false });
  const [results, setResults] = useState<SkillSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [validation, setValidation] = useState("");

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
    if (!targets.length) {
      setValidation("請先選擇至少一項技能，再開始搜尋。");
      return;
    }
    if (options.includeWeaponSkills && !build.weapon) {
      setValidation("已勾選包含武器技能，請先選擇武器。");
      return;
    }
    setValidation("");
    setSearching(true);
    window.setTimeout(() => {
      setResults(optimizeSkillBuilds(data, targets, options, build.target, build.weapon));
      setSearching(false);
    }, 20);
  };

  const clearSearch = () => {
    setSelected({});
    setQuery("");
    setResults([]);
    setValidation("");
  };

  const skillName = (id: string) => data.skills.find((skill) => skill.id === id)?.name ?? id;
  const weapon = build.weapon ? data.weapons.find((entry) => entry.id === build.weapon?.id) ?? null : null;
  const weaponGrade = weapon && build.weapon ? weaponGradeOf(weapon, build.weapon.grade) : null;
  const weaponElement = weapon ? data.elements[weapon.element] : null;
  const selectWeapon = (id: string) => {
    const found = data.weapons.find((entry) => entry.id === id);
    if (!found) return;
    onChange({
      ...build,
      weapon: { id, grade: found.grades[found.grades.length - 1].g, level: 1 },
    });
    setValidation("");
    setWeaponPickerOpen(false);
  };
  const equipmentRows = (result: SkillSearchResult) => {
    const rows: { key: string; label: string; name: string; meta: string; image: string; skills: string[] }[] = [];
    const resultWeapon = result.build.weapon ? data.weapons.find((entry) => entry.id === result.build.weapon?.id) : null;
    if (resultWeapon && result.build.weapon) {
      const grade = weaponGradeOf(resultWeapon, result.build.weapon.grade);
      rows.push({
        key: "weapon",
        label: "武器",
        name: grade.name,
        meta: `Lv${result.build.weapon.level}`,
        image: resultWeapon.image,
        skills: grade.skills.map(([id, level]) => `${skillName(id)} Lv${level}`),
      });
    }
    PARTS.forEach((part) => {
      const selection = result.build.armor[part];
      const piece = selection ? data.armor.find((entry) => entry.id === selection.id) : null;
      if (!piece || !selection) return;
      const grade = armorGradeOf(piece, selection.grade);
      rows.push({
        key: part,
        label: data.armorParts.find((entry) => entry.id === part)?.name ?? part,
        name: piece.name,
        meta: "",
        image: piece.image,
        skills: [
          ...grade.skills.map(([id, level]) => `${skillName(id)} Lv${level}`),
          ...selection.drifts.filter(Boolean).map((id) => `${skillName(id)}（漂移）`),
        ],
      });
    });
    return rows;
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
            onChange={(event) => {
              setOptions({ ...options, includeWeaponSkills: event.target.checked });
              setValidation("");
              setResults([]);
            }}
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
      </div>

      {options.includeWeaponSkills && (
        <div className={`search-weapon ${weapon ? "has-weapon" : "needs-weapon"}`}>
          {weapon && weaponGrade && build.weapon ? (
            <>
              <img src={thumb(weapon.image, 120)} alt={weapon.name} />
              <div className="search-weapon-info">
                <span className="chip">{data.weaponTypes.find((entry) => entry.id === weapon.type)?.name ?? weapon.type}</span>
                {weaponElement && <span className="chip element" style={elementStyle(weaponElement.color)}>{weaponElement.name}</span>}
                <strong>{weaponGrade.name}</strong>
                <small>{weapon.seriesName}・G{weaponGrade.g}・技能 {weaponGrade.skills.length ? weaponGrade.skills.map(([id, level]) => `${skillName(id)} Lv${level}`).join("、") : "無"}</small>
              </div>
              <div className="search-weapon-controls">
                <select
                  aria-label="武器級別"
                  value={build.weapon.grade}
                  onChange={(event) => onChange({ ...build, weapon: { ...build.weapon!, grade: Number(event.target.value) } })}
                >
                  {weapon.grades.map((grade) => <option key={grade.g} value={grade.g}>G{grade.g}</option>)}
                </select>
                <select
                  aria-label="武器強化等級"
                  value={build.weapon.level}
                  onChange={(event) => onChange({ ...build, weapon: { ...build.weapon!, level: Number(event.target.value) } })}
                >
                  {[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>Lv{level}</option>)}
                </select>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setWeaponPickerOpen(true)}>更換武器</button>
              </div>
            </>
          ) : (
            <>
              <div className="search-weapon-empty">＋</div>
              <div>
                <strong>請先選擇武器</strong>
                <p>搜尋器會以這把武器的裝備技能計算完成率。</p>
              </div>
              <button className="btn btn-primary btn-sm" type="button" onClick={() => setWeaponPickerOpen(true)}>選擇武器</button>
            </>
          )}
        </div>
      )}

      <div className="skill-search-toolbar">
        <input
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋技能名稱…"
          aria-label="搜尋技能名稱"
        />
        <div className="search-actions">
          <button className="btn btn-primary" type="button" onClick={search} disabled={!targets.length || searching || (options.includeWeaponSkills && !build.weapon)}>
            {searching ? "搜尋中…" : "搜尋最佳配裝"}
          </button>
          <button className="btn btn-ghost" type="button" onClick={clearSearch} disabled={!targets.length && !query && !results.length}>
            清除
          </button>
        </div>
      </div>

      {options.includeWeaponSkills && !build.weapon && <p className="search-validation">請先選擇武器，才能搜尋包含武器技能的組合。</p>}
      {validation && <p className="search-validation">{validation}</p>}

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
          {results.map((result, index) => {
            const percent = Math.round(result.completion * 100);
            return (
              <article className="search-result" key={`${index}-${result.completion}`}>
                <div className="result-header">
                  <div className="result-rank">#{index + 1}</div>
                  <div>
                    <strong className="result-percent">{percent}%</strong>
                    <span className="result-percent-label">完成率</span>
                  </div>
                  <div className="result-actions">
                    <button className="btn btn-primary btn-sm" type="button" onClick={() => onSaveBuild(result.build)}>
                      儲存配裝
                    </button>
                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => onShareBuild(result.build)}>
                      分享配裝
                    </button>
                  </div>
                </div>
                <div className="completion-track"><i style={{ width: `${percent}%` }} /></div>
                <div className="result-equipment-list">
                  {equipmentRows(result).map((row) => (
                    <div className="result-equipment" key={row.key}>
                      <span className="result-equipment-label">{row.label}</span>
                      <img src={thumb(row.image, 96)} alt="" loading="lazy" />
                      <div className="result-equipment-info">
                        <strong>{row.name}</strong>
                        {row.meta && <small>{row.meta}</small>}
                        <div className="result-equipment-skills">
                          {row.skills.length ? row.skills.map((skill) => <span className="chip skill" key={skill}>{skill}</span>) : <span className="chip muted">無技能</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="result-targets">
                  <div className="result-targets-title">目前技能</div>
                  <div className="result-actual-skills">
                    {computeStats(data, result.build).skills.map((total) => (
                      <span className="chip skill" key={total.skill.id}>{total.skill.name} Lv{Math.min(total.level, total.skill.max)}</span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {weaponPickerOpen && (
        <WeaponPicker
          data={data}
          currentId={build.weapon?.id ?? null}
          onSelect={selectWeapon}
          onClose={() => setWeaponPickerOpen(false)}
        />
      )}
    </section>
  );
}
