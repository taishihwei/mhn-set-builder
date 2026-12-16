import { useMemo, useState } from "react";
import { armorGradeOf, computeStats, optimizeSkillBuilds, PARTS, weaponGradeOf } from "../lib/game";
import WeaponPicker from "./WeaponPicker";
import { elementIcon, thumb, weaponTypeIcon } from "../lib/ui";
import type { Build, GameData, SkillSearchOptions, SkillSearchResult, SkillSearchTarget } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onApply: (build: Build) => void;
  onChange: (build: Build) => void;
}

type ResultPart = "weapon" | "HEAD" | "CHEST" | "ARMS" | "TORSO" | "LEGS";

const armorPartIcons: Record<Exclude<ResultPart, "weapon">, string> = {
  HEAD: "head",
  CHEST: "chest",
  ARMS: "arms",
  TORSO: "waist",
  LEGS: "legs",
};

const armorPartLabels: Record<Exclude<ResultPart, "weapon">, string> = {
  HEAD: "頭部",
  CHEST: "身體",
  ARMS: "腕部",
  TORSO: "腰部",
  LEGS: "腳部",
};

function ResultPartIcon({ part, weaponType }: { part: ResultPart; weaponType?: string }) {
  if (part === "weapon") {
    return <img src={weaponTypeIcon(weaponType ?? "GREAT_SWORD")} alt="武器" />;
  }
  const iconName = armorPartIcons[part];
  return <img src={`${import.meta.env.BASE_URL}assets/armor-parts/${iconName}.svg`} alt={armorPartLabels[part]} />;
}

export default function SkillSearch({ data, build, onChange }: Props) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SkillSearchOptions>({ includeWeaponSkills: false, includeDrifts: true });
  const [results, setResults] = useState<SkillSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [validation, setValidation] = useState("");

  const skills = useMemo(
    () => data.skills.filter((skill) => skill.name.toLowerCase().includes(query.trim().toLowerCase())),
    [data.skills, query],
  );
  const hasSkillQuery = query.trim().length > 0;
  const targets = Object.entries(selected).map(([id, level]) => ({ id, level } satisfies SkillSearchTarget));

  const toggleSkill = (id: string, max: number) => {
    setSelected((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = max;
      return next;
    });
    setResults([]);
    setValidation("");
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
    setQuery("");
    setSearching(true);
    window.setTimeout(() => {
      setResults(optimizeSkillBuilds(data, targets, options, build.target, build.weapon));
      setSearching(false);
    }, 20);
  };

  const clearSearch = () => {
    setSelected({});
    setQuery("");
    setOptions({ includeWeaponSkills: false, includeDrifts: true });
    setResults([]);
    setValidation("");
    if (build.weapon) onChange({ ...build, weapon: null });
  };

  const clearSkillConditions = () => {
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
        weapon: {
          id,
          grade: found.grades[found.grades.length - 1].g,
          level: found.grades[found.grades.length - 1].levels.length,
        },
      });
    setValidation("");
    setWeaponPickerOpen(false);
  };
  const officialMonsterIcon = (series: string) => {
    const monsterId = series.replace(/^SERIES_/, "").toLowerCase();
    return data.monsters.find((entry) => entry.id === monsterId) ?? null;
  };
  const equipmentRows = (result: SkillSearchResult) => {
    const rows: { key: string; part: ResultPart; label: string; name: string; meta: string; image: string; monsterIcon: string; monsterName: string; skills: string[]; weaponType?: string }[] = [];
    const resultWeapon = result.build.weapon ? data.weapons.find((entry) => entry.id === result.build.weapon?.id) : null;
    if (resultWeapon && result.build.weapon) {
      const grade = weaponGradeOf(resultWeapon, result.build.weapon.grade);
      const monster = officialMonsterIcon(resultWeapon.series);
      rows.push({
        key: "weapon",
        part: "weapon",
        label: "武器",
        name: grade.name,
        meta: "",
        image: resultWeapon.image,
        monsterIcon: monster?.icon ?? resultWeapon.image,
        monsterName: monster?.name ?? resultWeapon.seriesName,
        skills: grade.skills.map(([id, level]) => `${skillName(id)} Lv${level}`),
        weaponType: resultWeapon.type,
      });
    }
    PARTS.forEach((part) => {
      const selection = result.build.armor[part];
      const piece = selection ? data.armor.find((entry) => entry.id === selection.id) : null;
      if (!piece || !selection) return;
      const grade = armorGradeOf(piece, selection.grade);
      const monster = officialMonsterIcon(piece.series);
      rows.push({
        key: part,
        part: part as ResultPart,
        label: data.armorParts.find((entry) => entry.id === part)?.name ?? part,
        name: piece.name,
        meta: "",
        image: piece.image,
        monsterIcon: monster?.icon ?? piece.image,
        monsterName: monster?.name ?? piece.seriesName,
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
      <div className="skill-query">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋技能名稱…"
          aria-label="搜尋技能名稱"
        />
      </div>

      {options.includeWeaponSkills && !build.weapon && (
        <p className="search-validation search-validation-action">
          <span>請先選擇武器，才能搜尋包含武器技能的組合。</span>
          <button type="button" onClick={() => setWeaponPickerOpen(true)}>選擇武器</button>
        </p>
      )}
      {validation && <p className="search-validation">{validation}</p>}

      {targets.length > 0 && (
        <div className="selected-skills-section">
          <div className="selected-skills-heading">
            <span>已選技能 <b>{targets.length}</b></span>
            <button type="button" onClick={clearSkillConditions}>清除技能</button>
          </div>
          <div className="selected-skills">
            {targets.map((target) => (
              <span className="selected-skill" key={target.id}>
                {skillName(target.id)}
                <select
                  value={target.level}
                  aria-label={`${skillName(target.id)}目標等級`}
                  onChange={(event) => {
                    setSelected({ ...selected, [target.id]: Number(event.target.value) });
                    setResults([]);
                    setValidation("");
                  }}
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
        </div>
      )}

      {hasSkillQuery && (
        <>
          <div className="result-count skill-result-count">符合 {skills.length} 項技能</div>
          {skills.length > 0 ? (
            <div className="skill-search-list">
              {skills.map((skill) => (
                <label className={`skill-option ${selected[skill.id] ? "selected" : ""}`} key={skill.id}>
                  <input type="checkbox" checked={Boolean(selected[skill.id])} onChange={() => toggleSkill(skill.id, skill.max)} />
                  <span>
                    <strong>{skill.name}</strong>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <div className="empty-hint skill-empty-hint">找不到符合「{query}」的技能</div>
          )}
        </>
      )}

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
                {weaponElement && weapon.element !== "NO_ELEMENT" ? (
                  <span className="search-weapon-element-icon" title={weaponElement.name} aria-label={weaponElement.name}>
                    <img src={elementIcon(weapon.element)} alt={weaponElement.name} />
                  </span>
                ) : (
                  <span className="chip muted">無屬性</span>
                )}
                <strong>{weaponGrade.name}</strong>
                <div className="weapon-skills search-weapon-skills">
                  {weaponGrade.skills.map(([id, level]) => <span className="chip" key={id}>{skillName(id)} Lv{level}</span>)}
                </div>
              </div>
              <div className="search-weapon-controls">
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => onChange({ ...build, weapon: null })}>卸下武器</button>
              </div>
            </>
          ) : (
            <>
              <button
                className="search-weapon-empty"
                type="button"
                aria-label="選擇武器"
                onClick={() => setWeaponPickerOpen(true)}
              >
                ＋
              </button>
              <div>
                <strong>請先選擇武器</strong>
              </div>
            </>
          )}
        </div>
      )}

      <div className="skill-search-toolbar skill-search-actions">
        <div className="search-actions">
          <button className="btn btn-primary" type="button" onClick={search} disabled={!targets.length || searching || (options.includeWeaponSkills && !build.weapon)}>
            {searching ? "搜尋中…" : "搜尋最佳配裝"}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={clearSearch}
            disabled={!targets.length && !query && !results.length && !options.includeWeaponSkills && !options.includeDrifts && !build.weapon}
          >
            清除
          </button>
        </div>
      </div>

      {options.includeWeaponSkills && !build.weapon && (
        <p className="search-validation search-validation-action">
          <span>請先選擇武器，才能搜尋包含武器技能的組合。</span>
          <button type="button" onClick={() => setWeaponPickerOpen(true)}>選擇武器</button>
        </p>
      )}
      {validation && <p className="search-validation">{validation}</p>}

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
                </div>
                <div className="completion-track"><i style={{ width: `${percent}%` }} /></div>
                <div className="result-equipment-list">
                  {equipmentRows(result).map((row) => (
                    <div className="result-equipment" key={row.key}>
                      <span className="result-equipment-label" aria-label={row.label} title={row.label}>
                        <ResultPartIcon part={row.part} weaponType={row.weaponType} />
                      </span>
                      <span className="result-equipment-monster" title={row.monsterName}>
                        <img src={thumb(row.monsterIcon, 96)} alt={row.monsterName} loading="lazy" />
                      </span>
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
