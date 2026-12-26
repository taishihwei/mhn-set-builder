import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { armorGradeOf, computeStats, indexData, optimizeSkillBuilds, PARTS, sortSkillTotals, weaponGradeOf } from "../lib/game";
import type { SkillTotal } from "../lib/game";
import WeaponPicker from "./WeaponPicker";
import SkillDetailSheet from "./SkillDetailSheet";
import { canSelectStyle, styleDisplayName, styleName, stylesForType } from "../lib/styles";
import { useI18n } from "../lib/i18n";
import { elementIcon, monsterForSeries, thumb, weaponTypeIcon } from "../lib/ui";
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

function ResultPartIcon({ part, weaponType, label }: { part: ResultPart; weaponType?: string; label: string }) {
  if (part === "weapon") {
    return <img src={weaponTypeIcon(weaponType ?? "GREAT_SWORD")} alt={label} />;
  }
  const iconName = armorPartIcons[part];
  return <img src={`${import.meta.env.BASE_URL}assets/armor-parts/${iconName}.svg`} alt={label} />;
}

/**
 * Stacked level blocks: one block per max level. Equipment levels fill in
 * gold (selected target) or gray (other skill); driftstone levels fill blue.
 */
function SkillLevelSegments({ total, isTarget }: { total: SkillTotal; isTarget: boolean }) {
  const { t } = useI18n();
  const max = total.skill.max;
  const equipment = Math.min(total.level - total.driftLevel, max);
  const drift = Math.min(total.driftLevel, max - equipment);
  return (
    <span
      className="skill-segments"
      role="img"
      aria-label={`${t("search.segmentsAria", { name: total.skill.name, level: Math.min(total.level, max), max })}${total.driftLevel ? t("search.segmentsDrift", { count: total.driftLevel }) : ""}`}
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

export default function SkillSearch({ data, build, onApply, onChange }: Props) {
  const { locale, t } = useI18n();
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SkillSearchOptions>({ includeWeaponSkills: false, includeDrifts: true });
  const [results, setResults] = useState<SkillSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState(false);
  const [validation, setValidation] = useState("");
  const [detailTotal, setDetailTotal] = useState<SkillTotal | null>(null);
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
    () =>
      data.skills.filter(
        (skill) =>
          skill.name.toLowerCase().includes(normalizedQuery) ||
          (skill.aliases ?? "").toLowerCase().includes(normalizedQuery),
      ),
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
      setValidation(t("search.validationNoSkill"));
      return;
    }
    if (options.includeWeaponSkills && !build.weapon) {
      setValidation(t("search.validationNeedWeapon"));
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
  const officialMonsterIcon = useCallback(
    (series: string) => monsterForSeries(indexes.monsters, series),
    [indexes.monsters],
  );
  const equipmentRows = useCallback((result: SkillSearchResult) => {
    const rows: { key: string; part: ResultPart; label: string; name: string; meta: string; image: string; monsterIcon: string; monsterName: string; skills: string[]; weaponType?: string }[] = [];
    const resultWeapon = result.build.weapon ? indexes.weapons.get(result.build.weapon.id) ?? null : null;
    if (resultWeapon && result.build.weapon) {
      const grade = weaponGradeOf(resultWeapon, result.build.weapon.grade);
      const monster = officialMonsterIcon(resultWeapon.series);
      rows.push({
        key: "weapon",
        part: "weapon",
        label: t("common.weapon"),
        name: grade.name,
        meta: "",
        image: resultWeapon.image,
        monsterIcon: monster?.icon ?? resultWeapon.image,
        monsterName: monster?.name ?? resultWeapon.seriesName,
        skills: [
          ...(styleName(resultWeapon.type, result.build.weapon.style, locale)
            ? [t("search.styleChip", { name: styleName(resultWeapon.type, result.build.weapon.style, locale)! })]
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
          ...selection.drifts.filter(Boolean).map((id) => t("search.driftChip", { name: skillName(id) })),
        ],
      });
    });
    return rows;
  }, [indexes.armor, indexes.armorParts, indexes.weapons, locale, officialMonsterIcon, skillName, t]);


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
          placeholder={t("search.skillPlaceholder")}
          aria-label={t("search.skillAria")}
        />
      </div>

      {validation && <p className="search-validation">{validation}</p>}

      {hasSkillQuery && (
        <>
          <div className="result-count skill-result-count">{t("search.matchingSkills", { count: skills.length })}</div>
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
            <div className="empty-hint skill-empty-hint">{t("search.noSkillMatch", { query })}</div>
          )}
        </>
      )}

      {targets.length > 0 && (
        <div className="selected-skills-section">
          <div className="selected-skills-heading">
            <span>{t("search.selectedSkills")} <b>{targets.length}</b></span>
            <button type="button" onClick={clearSkillConditions}>{t("search.clearSkills")}</button>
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
                  <span className="level-stepper" role="group" aria-label={t("search.targetLevelAria", { name: skillName(target.id) })}>
                    <button type="button" disabled={target.level <= 1} onClick={() => setLevel(target.level - 1)} aria-label={t("common.levelDown")}>−</button>
                    <b>Lv{target.level}</b>
                    <button type="button" disabled={target.level >= max} onClick={() => setLevel(target.level + 1)} aria-label={t("common.levelUp")}>＋</button>
                  </span>
                  <button type="button" className="selected-skill-remove" onClick={() => toggleSkill(target.id, target.level)} aria-label={t("search.removeSkillAria", { name: skillName(target.id) })}>
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="search-options">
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
          <span>{t("search.includeDrifts")}</span>
        </label>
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
          <span>{t("search.includeWeaponSkills")}</span>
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
                  <span className="chip muted">{t("common.noElement")}</span>
                )}
                <strong>{weaponGrade.name}</strong>
                <div className="weapon-skills search-weapon-skills">
                  {weaponGrade.skills.map(([id, level]) => <span className="chip" key={id}>{skillName(id)} Lv{level}</span>)}
                </div>
              </div>
              </div>
              <div className="search-weapon-controls">
                {canSelectStyle(weapon, build.weapon.grade) && (
                  <div className="style-segmented" role="group" aria-label={t("search.chooseStyleAria")}>
                    {[{ id: "", name: t("search.noStyle") }, ...stylesForType(weapon.type).map((style) => ({ id: style.id, name: styleDisplayName(style, locale) }))].map((style) => (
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
                  {t("common.remove")}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                className="search-weapon-empty"
                type="button"
                aria-label={t("search.selectWeapon")}
                onClick={() => setWeaponPickerOpen(true)}
              >
                ＋
              </button>
              <div>
                <strong>{t("search.selectWeaponFirst")}</strong>
              </div>
            </>
          )}
        </div>
      )}

      <div className="skill-search-toolbar skill-search-actions">
        <div className="search-actions">
          <button className="btn btn-primary" type="button" onClick={search} disabled={!targets.length || searching || (options.includeWeaponSkills && !build.weapon)}>
            {searching ? t("search.searching") : t("search.searchBest")}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={clearSearch}
            disabled={!targets.length && !query && !results.length && !options.includeWeaponSkills && !options.includeDrifts && !build.weapon}
          >
            {t("common.clear")}
          </button>
        </div>
      </div>

      {options.includeWeaponSkills && !build.weapon && (
        <p className="search-validation search-validation-action">
          <span>{t("search.needWeaponHint")}</span>
          <button type="button" onClick={() => setWeaponPickerOpen(true)}>{t("search.selectWeapon")}</button>
        </p>
      )}
      {validation && <p className="search-validation">{validation}</p>}

      {results.length > 0 && (
        <div className="search-results">
          <div className="results-heading">
            <div>
              <h3>{t("search.resultsTitle")}</h3>
              <span>{t("search.resultsSort")}</span>
            </div>
            {resultComparison && (
              <div className="result-comparison" aria-label={t("search.comparisonAria")}>
                <span><b>{resultComparison.best}%</b> {t("search.best")}</span>
                <span><b>{resultComparison.average}%</b> {t("search.average")}</span>
                <span><b>{resultComparison.completeCount}</b> {t("search.completeSets")}</span>
              </div>
            )}
          </div>
          {preparedResults.map(({ result, index, percent, rows, stats, achievedTargets, missingTargets }) => (
              <article className="search-result" key={`${index}-${result.completion}`}>
                <div className="result-header">
                  <div className="result-rank">#{index + 1}</div>
                  <div>
                    <strong className="result-percent">{percent}%</strong>
                    <span className="result-percent-label">{t("search.completion")}</span>
                  </div>
                  <div className="result-card-status">
                    <b>{achievedTargets}/{targets.length}</b>
                    <span>{t("search.targetSkills")}</span>
                  </div>
                </div>
                <div className="completion-track"><i style={{ width: `${percent}%` }} /></div>
                <div className="result-card-meta">
                  <span>{missingTargets ? t("search.missingTargets", { count: missingTargets }) : t("search.allTargetsMet")}</span>
                  {index === 0 && <span className="result-best-badge">{t("search.topPick")}</span>}
                </div>
                <div className="result-equipment-list">
                  {rows.map((row) => (
                    <div className="result-equipment" key={row.key}>
                      <span className="result-equipment-label" aria-label={row.label} title={row.label}>
                        <ResultPartIcon part={row.part} weaponType={row.weaponType} label={row.label} />
                      </span>
                      <span className="result-equipment-monster" title={row.monsterName}>
                        <img src={thumb(row.monsterIcon, 96)} alt={row.monsterName} loading="lazy" />
                      </span>
                      <div className="result-equipment-info">
                        <strong>{row.name}</strong>
                        {row.meta && <small>{row.meta}</small>}
                        <div className="result-equipment-skills">
                          {row.skills.length ? row.skills.map((skill) => <span className="chip skill" key={skill}>{skill}</span>) : <span className="chip muted">{t("common.noSkill")}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="result-targets">
                  <div className="result-targets-head">
                    <span className="result-targets-title">{t("search.currentSkills")}</span>
                    <span className="skill-legend">
                      <span><i className="eq" />{t("search.legendSelected")}</span>
                      <span><i className="dr" />{t("search.legendDrift")}</span>
                      <span><i className="ot" />{t("search.legendOther")}</span>
                    </span>
                  </div>
                  <div className="result-skill-list">
                    {sortSkillTotals(stats.skills)
                      .sort((a, b) => Number(targets.some((t) => t.id === b.skill.id)) - Number(targets.some((t) => t.id === a.skill.id)))
                      .map((total) => {
                        const isTarget = targets.some((t) => t.id === total.skill.id);
                        return (
                          <button
                            type="button"
                            className={`result-skill-row result-skill-button${isTarget ? "" : " other"}`}
                            key={total.skill.id}
                            onClick={() => setDetailTotal(total)}
                            aria-label={t("stats.skillDetailAria", { name: total.skill.name })}
                            title={total.skill.name}
                          >
                            <span className="result-skill-name">{total.skill.name}</span>
                            <SkillLevelSegments total={total} isTarget={isTarget} />
                            <span className="result-skill-level">{Math.min(total.level, total.skill.max)}/{total.skill.max}</span>
                            <span className="result-skill-chevron" aria-hidden="true">›</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary result-apply-button"
                  onClick={() =>
                    onApply({
                      ...result.build,
                      weapon: (result.build.weapon ?? build.weapon)
                        ? { ...(result.build.weapon ?? build.weapon)!, level: 5 }
                        : null,
                      armor: Object.fromEntries(
                        PARTS.map((part) => [
                          part,
                          result.build.armor[part] ? { ...result.build.armor[part]!, level: 5 } : null,
                        ]),
                      ),
                    })
                  }
                >
                  {t("search.applyAndAdjust")}
                </button>
              </article>
          ))}
        </div>
      )}

      {hasSearched && !searching && results.length === 0 && (
        <div className="search-empty-state">
          <strong>{t("search.emptyTitle")}</strong>
          <span>{t("search.emptyHint")}</span>
        </div>
      )}

      {detailTotal && <SkillDetailSheet total={detailTotal} onClose={() => setDetailTotal(null)} />}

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
