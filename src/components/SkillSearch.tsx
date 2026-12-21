import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { armorGradeOf, computeStats, indexData, optimizeSkillBuilds, PARTS, weaponGradeOf } from "../lib/game";
import type { SkillTotal } from "../lib/game";
import WeaponPicker from "./WeaponPicker";
import { canSelectStyle, styleName, stylesForType } from "../lib/styles";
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

/**
 * Stacked level blocks: one block per max level. Equipment levels fill in
 * gold (selected target) or gray (other skill); driftstone levels fill blue.
 */
function SkillLevelSegments({ total, isTarget }: { total: SkillTotal; isTarget: boolean }) {
  const max = total.skill.max;
  const equipment = Math.min(total.level - total.driftLevel, max);
  const drift = Math.min(total.driftLevel, max - equipment);
  return (
    <span
      className="skill-segments"
      role="img"
      aria-label={`${total.skill.name} Lv${Math.min(total.level, max)}/${max}${total.driftLevel ? `，含漂流石 +${total.driftLevel}` : ""}`}
    >
      {Array.from({ length: max }, (_, index) => (
        <i
          key={index}
          className={index < equipment ? (isTarget ? "eq" : "ot") : index < equipment + drift ? "dr" : ""}
        />
      ))}
    </span>
  );
}

export default function SkillSearch({ data, build, onChange }: Props) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SkillSearchOptions>({ includeWeaponSkills: false, includeDrifts: true });
  const [results, setResults] = useState<SkillSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [validation, setValidation] = useState("");
  const searchTimerRef = useRef<number | null>(null);

  const indexes = useMemo(() => ({
    ...indexData(data),
    armorParts: new Map(data.armorParts.map((part) => [part.id, part])),
    weaponTypes: new Map(data.weaponTypes.map((type) => [type.id, type])),
  }), [data]);

  useEffect(() => () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
    }
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const skills = useMemo(
    () => data.skills.filter((skill) => skill.name.toLowerCase().includes(normalizedQuery)),
    [data.skills, normalizedQuery],
  );
  const hasSkillQuery = query.trim().length > 0;
  const targets = useMemo(
    () => Object.entries(selected).map(([id, level]) => ({ id, level } satisfies SkillSearchTarget)),
    [selected],
  );

  const cancelPendingSearch = () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    setSearching(false);
  };

  const toggleSkill = (id: string, max: number) => {
    setSelected((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = max;
      return next;
    });
    cancelPendingSearch();
    setResults([]);
    setHasSearched(false);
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
    setHasSearched(true);
    setSearching(true);
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = window.setTimeout(() => {
      setResults(optimizeSkillBuilds(data, targets, options, build.target, build.weapon));
      setSearching(false);
      searchTimerRef.current = null;
    }, 20);
  };

  const clearSearch = () => {
    cancelPendingSearch();
    setSelected({});
    setQuery("");
    setOptions({ includeWeaponSkills: false, includeDrifts: true });
    setResults([]);
    setHasSearched(false);
    setValidation("");
    if (build.weapon) onChange({ ...build, weapon: null });
  };

  const clearSkillConditions = () => {
    cancelPendingSearch();
    setSelected({});
    setQuery("");
    setResults([]);
    setHasSearched(false);
    setValidation("");
  };

  const skillName = useCallback((id: string) => indexes.skills.get(id)?.name ?? id, [indexes.skills]);
  const weapon = build.weapon ? indexes.weapons.get(build.weapon.id) ?? null : null;
  const weaponGrade = weapon && build.weapon ? weaponGradeOf(weapon, build.weapon.grade) : null;
  const weaponElement = weapon ? data.elements[weapon.element] : null;
  const selectWeapon = (id: string) => {
    const found = indexes.weapons.get(id);
    if (!found) return;
      onChange({
        ...build,
        weapon: {
          id,
          grade: found.grades[found.grades.length - 1].g,
          level: found.grades[found.grades.length - 1].levels.length,
        },
    });
    cancelPendingSearch();
    setValidation("");
    setResults([]);
    setHasSearched(false);
    setWeaponPickerOpen(false);
  };
  const officialMonsterIcon = useCallback((series: string) => {
    const monsterId = series.replace(/^SERIES_/, "").toLowerCase();
    return indexes.monsters.get(monsterId) ?? null;
  }, [indexes.monsters]);
  const equipmentRows = useCallback((result: SkillSearchResult) => {
    const rows: { key: string; part: ResultPart; label: string; name: string; meta: string; image: string; monsterIcon: string; monsterName: string; skills: string[]; weaponType?: string }[] = [];
    const resultWeapon = result.build.weapon ? indexes.weapons.get(result.build.weapon.id) ?? null : null;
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
        skills: [
          ...(styleName(resultWeapon.type, result.build.weapon.style)
            ? [`風格：${styleName(resultWeapon.type, result.build.weapon.style)}`]
            : []),
          ...grade.skills.map(([id, level]) => `${skillName(id)} Lv${level}`),
        ],
        weaponType: resultWeapon.type,
      });
    }
    PARTS.forEach((part) => {
      const selection = result.build.armor[part];
      const piece = selection ? indexes.armor.get(selection.id) ?? null : null;
      if (!piece || !selection) return;
      const grade = armorGradeOf(piece, selection.grade);
      const monster = officialMonsterIcon(piece.series);
      rows.push({
        key: part,
        part: part as ResultPart,
        label: indexes.armorParts.get(part)?.name ?? part,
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
  }, [indexes.armor, indexes.armorParts, indexes.weapons, officialMonsterIcon, skillName]);

  const searchState = searching
    ? { tone: "searching", title: "正在計算最佳配裝", detail: "正在依照目前技能與搜尋選項整理結果。" }
    : hasSearched && results.length > 0
      ? { tone: "success", title: `已找到 ${results.length} 組配裝`, detail: "結果已依完成率由高到低排列。" }
      : hasSearched
        ? { tone: "empty", title: "沒有符合的配裝", detail: "可以降低技能等級，或調整武器技能與漂流石選項。" }
        : !targets.length
          ? { tone: "idle", title: "第 1 步：搜尋並選擇技能", detail: "輸入技能名稱後勾選技能，開始建立搜尋條件。" }
          : options.includeWeaponSkills && !build.weapon
            ? { tone: "warning", title: "還需要選擇武器", detail: "包含武器技能時，請先選擇一把武器。" }
            : { tone: "ready", title: "條件已準備", detail: `已選 ${targets.length} 項技能，可調整等級後搜尋。` };

  const resultComparison = useMemo(() => {
    if (!results.length) return null;
    const completionValues = results.map((result) => result.completion);
    const average = completionValues.reduce((sum, value) => sum + value, 0) / results.length;
    const completeCount = results.filter((result) => result.completion >= 1).length;
    return {
      best: Math.round(Math.max(...completionValues) * 100),
      average: Math.round(average * 100),
      completeCount,
    };
  }, [results]);

  const preparedResults = useMemo(
    () => results.map((result, index) => {
      const stats = computeStats(data, result.build);
      const percent = Math.round(result.completion * 100);
      const achievedTargets = targets.filter((target) => (result.achieved[target.id] ?? 0) >= target.level).length;
      return {
        result,
        index,
        percent,
        rows: equipmentRows(result),
        stats,
        achievedTargets,
        missingTargets: targets.length - achievedTargets,
      };
    }),
    [data, equipmentRows, results, targets],
  );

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

      <div className={`search-flow-state ${searchState.tone}`} role="status" aria-live="polite">
        <span className="search-flow-indicator" aria-hidden="true" />
        <div>
          <strong>{searchState.title}</strong>
          <span>{searchState.detail}</span>
        </div>
      </div>

      {validation && <p className="search-validation">{validation}</p>}

      {targets.length > 0 && (
        <div className="selected-skills-section">
          <div className="selected-skills-heading">
            <span>已選技能 <b>{targets.length}</b></span>
            <button type="button" onClick={clearSkillConditions}>清除技能</button>
          </div>
          <div className="selected-skills">
            {targets.map((target) => {
              const max = data.skills.find((skill) => skill.id === target.id)?.max ?? target.level;
              const setLevel = (level: number) => {
                setSelected((current) => ({ ...current, [target.id]: Math.min(max, Math.max(1, level)) }));
                cancelPendingSearch();
                setResults([]);
                setHasSearched(false);
                setValidation("");
              };
              return (
                <div className="selected-skill" key={target.id}>
                  <span className="selected-skill-name">{skillName(target.id)}</span>
                  <span className="level-stepper" role="group" aria-label={`${skillName(target.id)}目標等級`}>
                    <button type="button" disabled={target.level <= 1} onClick={() => setLevel(target.level - 1)} aria-label="降低等級">−</button>
                    <b>Lv{target.level}</b>
                    <button type="button" disabled={target.level >= max} onClick={() => setLevel(target.level + 1)} aria-label="提高等級">＋</button>
                  </span>
                  <button type="button" className="selected-skill-remove" onClick={() => toggleSkill(target.id, target.level)} aria-label={`移除${skillName(target.id)}`}>
                    ×
                  </button>
                </div>
              );
            })}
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
              cancelPendingSearch();
              setValidation("");
              setResults([]);
              setHasSearched(false);
            }}
          />
          <span>包含武器技能</span>
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={options.includeDrifts}
            onChange={(event) => {
              setOptions({ ...options, includeDrifts: event.target.checked });
              cancelPendingSearch();
              setResults([]);
              setHasSearched(false);
            }}
          />
          <span>包含漂流石技能</span>
        </label>
      </div>

      {options.includeWeaponSkills && (
        <div className={`search-weapon ${weapon ? "has-weapon" : "needs-weapon"}`}>
          {weapon && weaponGrade && build.weapon ? (
            <>
              <div className="search-weapon-main">
              <img src={thumb(weapon.image, 120)} alt={weapon.name} />
              <div className="search-weapon-info">
                <span className="chip">{indexes.weaponTypes.get(weapon.type)?.name ?? weapon.type}</span>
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
              </div>
              <div className="search-weapon-controls">
                {canSelectStyle(weapon, build.weapon.grade) && (
                  <div className="style-segmented" role="group" aria-label="選擇風格">
                    {[{ id: "", name: "無風格" }, ...stylesForType(weapon.type)].map((style) => (
                      <button
                        key={style.id || "none"}
                        type="button"
                        className={(build.weapon!.style ?? "") === style.id ? "on" : ""}
                        aria-pressed={(build.weapon!.style ?? "") === style.id}
                        onClick={() =>
                          onChange({
                            ...build,
                            weapon: { ...build.weapon!, style: style.id || null },
                          })
                        }
                      >
                        {style.name}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() => {
                    cancelPendingSearch();
                    setResults([]);
                    setHasSearched(false);
                    onChange({ ...build, weapon: null });
                  }}
                >
                  卸下
                </button>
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
            <div>
              <h3>最佳配裝結果</h3>
              <span>完成率由高到低排列</span>
            </div>
            {resultComparison && (
              <div className="result-comparison" aria-label="配裝結果比較摘要">
                <span><b>{resultComparison.best}%</b> 最高</span>
                <span><b>{resultComparison.average}%</b> 平均</span>
                <span><b>{resultComparison.completeCount}</b> 組全達成</span>
              </div>
            )}
          </div>
          {preparedResults.map(({ result, index, percent, rows, stats, achievedTargets, missingTargets }) => (
              <article className="search-result" key={`${index}-${result.completion}`}>
                <div className="result-header">
                  <div className="result-rank">#{index + 1}</div>
                  <div>
                    <strong className="result-percent">{percent}%</strong>
                    <span className="result-percent-label">完成率</span>
                  </div>
                  <div className="result-card-status">
                    <b>{achievedTargets}/{targets.length}</b>
                    <span>目標技能</span>
                  </div>
                </div>
                <div className="completion-track"><i style={{ width: `${percent}%` }} /></div>
                <div className="result-card-meta">
                  <span>{missingTargets ? `尚缺 ${missingTargets} 項目標技能` : "已達成全部目標技能"}</span>
                  {index === 0 && <span className="result-best-badge">推薦首選</span>}
                </div>
                <div className="result-equipment-list">
                  {rows.map((row) => (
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
                  <div className="result-targets-head">
                    <span className="result-targets-title">目前技能</span>
                    <span className="skill-legend">
                      <span><i className="eq" />已選技能</span>
                      <span><i className="dr" />漂流石</span>
                      <span><i className="ot" />其他</span>
                    </span>
                  </div>
                  <div className="result-skill-list">
                    {[...stats.skills]
                      .sort((a, b) => Number(targets.some((t) => t.id === b.skill.id)) - Number(targets.some((t) => t.id === a.skill.id)))
                      .map((total) => {
                        const isTarget = targets.some((t) => t.id === total.skill.id);
                        return (
                          <div className={`result-skill-row${isTarget ? "" : " other"}`} key={total.skill.id}>
                            <span className="result-skill-name">{total.skill.name}</span>
                            <SkillLevelSegments total={total} isTarget={isTarget} />
                            <span className="result-skill-level">{Math.min(total.level, total.skill.max)}/{total.skill.max}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </article>
          ))}
        </div>
      )}

      {hasSearched && !searching && results.length === 0 && (
        <div className="search-empty-state">
          <strong>目前沒有符合條件的組合</strong>
          <span>請嘗試降低目標技能等級，或調整武器技能與漂流石選項後再搜尋。</span>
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
