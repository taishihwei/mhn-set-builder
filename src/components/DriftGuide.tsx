import { useEffect, useMemo, useRef, useState } from "react";
import {
  attemptsForConfidence,
  cumulativeProbability,
  expectedAttempts,
  formatAttempts,
  formatPercent,
  stoneTotalWeight,
  targetProbability,
} from "../lib/drift";
import { thumb } from "../lib/ui";
import type { Driftstone, GameData } from "../types";
import { useI18n } from "../lib/i18n";
import { clearEntityParam, parseEntityParam } from "../lib/deepLink";

interface Props {
  data: GameData;
}

type StoneCategory = "ALL" | "COLORED" | "PURE" | "MYSTERIOUS";

// Pure driftstones yield exactly one skill; do not key off the zh name,
// which changes under a locale overlay.
const isPure = (stone: Driftstone) => !stone.weightUnknown && stone.skills.length === 1;

export default function DriftGuide({ data }: Props) {
  const { locale, t } = useI18n();
  const skillById = useMemo(() => new Map(data.skills.map((skill) => [skill.id, skill])), [data.skills]);

  // Every skill obtainable through drift melding, for the target picker.
  const driftSkillIds = useMemo(() => {
    const ids = new Set<string>();
    data.driftstones.forEach((stone) => stone.skills.forEach(([id]) => ids.add(id)));
    return ids;
  }, [data.driftstones]);

  const [targetIds, setTargetIds] = useState<string[]>(() =>
    driftSkillIds.has("FIGHTING_SPIRIT") ? ["FIGHTING_SPIRIT"] : [],
  );
  const [skillQuery, setSkillQuery] = useState("");
  const [attempts, setAttempts] = useState(20);
  const [category, setCategory] = useState<StoneCategory>("ALL");
  const [stoneQuery, setStoneQuery] = useState("");
  // Landing-page deep link (?stone=<id>): expand + highlight that stone.
  // Category/query start at ALL/"" so it is always in the visible list;
  // the calculator's default target above is untouched.
  const [highlightId, setHighlightId] = useState<string | null>(() =>
    parseEntityParam(
      window.location.search,
      "stone",
      data.driftstones.map((stone) => stone.id),
    ),
  );
  const [expandedId, setExpandedId] = useState<string | null>(highlightId);
  const highlightRef = useRef<HTMLElement | null>(null);
  const calculatorRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (highlightId) highlightRef.current?.scrollIntoView({ block: "start" });
    // Only on arrival; clearing the highlight must not scroll again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearHighlight = () => {
    if (!highlightId) return;
    setHighlightId(null);
    clearEntityParam("stone");
  };

  const matchingSkills = useMemo(() => {
    const needle = skillQuery.trim().toLowerCase();
    if (!needle) return [];
    return data.skills
      .filter(
        (skill) =>
          driftSkillIds.has(skill.id) &&
          !targetIds.includes(skill.id) &&
          (skill.name.toLowerCase().includes(needle) ||
            (skill.aliases ?? "").toLowerCase().includes(needle)),
      )
      .slice(0, 10);
  }, [data.skills, driftSkillIds, skillQuery, targetIds]);

  const bestProbability = (skillId: string) =>
    Math.max(0, ...data.driftstones.map((stone) => targetProbability(stone, [skillId])));

  const addTarget = (skillId: string) => {
    setTargetIds((current) => (current.includes(skillId) ? current : [...current, skillId]));
    setSkillQuery("");
  };

  const addTargetAndScroll = (skillId: string) => {
    addTarget(skillId);
    calculatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const rows = useMemo(
    () =>
      data.driftstones
        .map((stone) => ({ stone, probability: targetProbability(stone, targetIds) }))
        .filter((row) => row.probability > 0)
        .sort((a, b) => b.probability - a.probability || a.stone.name.localeCompare(b.stone.name, locale === "en" ? "en" : locale === "ja" ? "ja" : "zh-Hant")),
    [data.driftstones, locale, targetIds],
  );

  const mysteriousCount = data.driftstones.filter((stone) => stone.weightUnknown).length;
  const pureCount = data.driftstones.filter(isPure).length;
  const coloredCount = data.driftstones.length - pureCount - mysteriousCount;

  const visibleStones = useMemo(() => {
    const needle = stoneQuery.trim().toLowerCase();
    return data.driftstones.filter((stone) => {
      if (category === "COLORED" && (isPure(stone) || stone.weightUnknown)) return false;
      if (category === "PURE" && !isPure(stone)) return false;
      if (category === "MYSTERIOUS" && !stone.weightUnknown) return false;
      if (!needle) return true;
      if (stone.name.toLowerCase().includes(needle)) return true;
      if ((stone.aliases ?? "").toLowerCase().includes(needle)) return true;
      return stone.skills.some(([id]) => {
        const skill = skillById.get(id);
        return (
          skill?.name.toLowerCase().includes(needle) ||
          (skill?.aliases ?? "").toLowerCase().includes(needle)
        );
      });
    });
  }, [category, data.driftstones, skillById, stoneQuery]);

  const clampAttempts = (value: number) =>
    setAttempts(Number.isFinite(value) ? Math.min(999, Math.max(1, Math.floor(value))) : 1);

  return (
    <div>
      <div className="page-intro">
        <h1>{t("drift.title")}</h1>
        <p>
          {t("drift.intro", { total: data.driftstones.length, colored: coloredCount, pure: pureCount, mysterious: mysteriousCount, skills: driftSkillIds.size })}
        </p>
      </div>

      <section ref={calculatorRef} className="card drift-calc" aria-label={t("drift.calcAria")}>
        <div className="drift-calc-head">
          <h2>{t("drift.calcTitle")}</h2>
          <span className="chip muted">{t("drift.calcHint")}</span>
        </div>

        <div className="filters">
          <input
            className="search-input"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            placeholder={t("drift.skillPlaceholder")}
            value={skillQuery}
            onChange={(event) => setSkillQuery(event.target.value)}
          />
        </div>

        {skillQuery.trim() && (
          <div className="drift-match-list">
            {matchingSkills.map((skill) => (
              <button key={skill.id} className="drift-match-item" onClick={() => addTarget(skill.id)}>
                <span className="drift-match-name">{skill.name}</span>
                <span className="chip skill">{bestProbability(skill.id) > 0 ? t("drift.bestChance", { percent: formatPercent(bestProbability(skill.id)) }) : t("drift.weightUnknown")}</span>
                <span className="drift-match-add">{t("drift.addTarget")}</span>
              </button>
            ))}
            {matchingSkills.length === 0 && <div className="empty-hint">{t("drift.noMeldableSkill")}</div>}
          </div>
        )}

        <div className="drift-targets">
          <span className="drift-targets-label">{t("drift.targetSkills")}</span>
          {targetIds.length === 0 && <span className="drift-targets-empty">{t("drift.noTarget")}</span>}
          {targetIds.map((id) => (
            <button
              key={id}
              className="drift-target-chip"
              onClick={() => setTargetIds((current) => current.filter((entry) => entry !== id))}
              aria-label={t("drift.removeTargetAria", { name: skillById.get(id)?.name ?? id })}
            >
              {skillById.get(id)?.name ?? id}
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>

        <div className="drift-attempts">
          <span className="drift-targets-label">{t("drift.attempts")}</span>
          <div className="level-stepper drift-stepper">
            <button onClick={() => clampAttempts(attempts - 1)} disabled={attempts <= 1} aria-label={t("drift.attemptsDown")}>
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              value={attempts}
              onChange={(event) => clampAttempts(Number(event.target.value))}
              aria-label={t("drift.attempts")}
            />
            <button onClick={() => clampAttempts(attempts + 1)} disabled={attempts >= 999} aria-label={t("drift.attemptsUp")}>
              ＋
            </button>
          </div>
          <input
            className="drift-slider"
            type="range"
            min={1}
            max={100}
            value={Math.min(100, attempts)}
            onChange={(event) => clampAttempts(Number(event.target.value))}
            aria-label={t("drift.attemptsSlider")}
          />
        </div>

        {targetIds.length > 0 && rows.length === 0 && (
          <div className="empty-hint">
            {targetIds.some((id) => data.driftstones.some((stone) => stone.weightUnknown && stone.skills.some(([skillId]) => skillId === id)))
              ? t("drift.weightUnknownNote")
              : t("drift.noStoneForTargets")}
          </div>
        )}

        <div className="drift-rows">
          {rows.map(({ stone, probability }, index) => {
            const expected = expectedAttempts(probability);
            const cumulative = cumulativeProbability(probability, attempts);
            const for95 = attemptsForConfidence(probability, 0.95);
            return (
              <article key={stone.id} className={`drift-row ${index === 0 ? "best" : ""}`}>
                <div className="drift-row-head">
                  <img src={thumb(stone.image, 80)} alt="" loading="lazy" />
                  <span className="drift-row-name">{stone.name}</span>
                  {probability >= 1 && <span className="chip drift-badge-guaranteed">{t("drift.guaranteed")}</span>}
                  {index === 0 && probability < 1 && <span className="chip drift-badge-best">{t("drift.highestChance")}</span>}
                </div>
                <div className="drift-stats">
                  <div>
                    <span>{t("drift.singleChance")}</span>
                    <b>{formatPercent(probability)}</b>
                  </div>
                  <div>
                    <span>{t("drift.expectedAttempts")}</span>
                    <b>{expected === null ? "—" : t("drift.expectedValue", { count: formatAttempts(expected) })}</b>
                  </div>
                  <div>
                    <span>{t("drift.atLeastOnce", { attempts })}</span>
                    <b>{formatPercent(cumulative)}</b>
                  </div>
                  <div>
                    <span>{t("drift.for95")}</span>
                    <b>{for95 === null ? "—" : t("drift.times", { count: for95 })}</b>
                  </div>
                </div>
                <div
                  className="drift-bar"
                  role="img"
                  aria-label={t("drift.barAria", { attempts, percent: formatPercent(cumulative) })}
                >
                  <span style={{ width: `${Math.min(100, cumulative * 100)}%` }} />
                </div>
              </article>
            );
          })}
        </div>

        <p className="drift-note">
          {t("drift.note")}
        </p>
      </section>

      <h2 className="drift-section-title">{t("drift.allStones")}</h2>

      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder={t("drift.stonePlaceholder")}
          value={stoneQuery}
          onChange={(event) => {
            clearHighlight();
            setStoneQuery(event.target.value);
          }}
        />
      </div>

      <div className="tabs">
        <button className={category === "ALL" ? "active" : ""} onClick={() => { clearHighlight(); setCategory("ALL"); }}>
          {t("drift.allCount", { count: data.driftstones.length })}
        </button>
        <button className={category === "COLORED" ? "active" : ""} onClick={() => { clearHighlight(); setCategory("COLORED"); }}>
          {t("drift.coloredCount", { count: coloredCount })}
        </button>
        <button className={category === "PURE" ? "active" : ""} onClick={() => { clearHighlight(); setCategory("PURE"); }}>
          {t("drift.pureCount", { count: pureCount })}
        </button>
        <button className={category === "MYSTERIOUS" ? "active" : ""} onClick={() => { clearHighlight(); setCategory("MYSTERIOUS"); }}>
          {t("drift.mysteriousCount", { count: mysteriousCount })}
        </button>
      </div>

      <div className="result-count">{t("drift.count", { count: visibleStones.length })}</div>

      <div className="drift-grid">
        {visibleStones.map((stone) => {
          const pure = isPure(stone);
          const totalWeight = stoneTotalWeight(stone);
          const pool = [...stone.skills].sort((a, b) => b[2] - a[2]);
          const expanded = expandedId === stone.id;
          const needle = stoneQuery.trim().toLowerCase();
          const matchedSkills = needle
            ? pool.filter(([id]) => {
                const skill = skillById.get(id);
                return (
                  skill?.name.toLowerCase().includes(needle) ||
                  (skill?.aliases ?? "").toLowerCase().includes(needle)
                );
              })
            : [];
          return (
            <article
              key={stone.id}
              ref={stone.id === highlightId ? highlightRef : undefined}
              className={`card drift-card${stone.id === highlightId ? " deep-link-highlight" : ""}`}
            >
              <div className="drift-card-head">
                {stone.image && <img src={thumb(stone.image, 80)} alt="" loading="lazy" />}
                <h3>{stone.name}</h3>
                <span className="chip muted">{stone.weightUnknown ? t("drift.featuredChip") : pure ? t("drift.pureChip") : t("drift.skillCountChip", { count: stone.skills.length })}</span>
              </div>

              {pure ? (
                <div className="drift-pure-skill">
                  <span>{skillById.get(pool[0][0])?.name ?? pool[0][0]} Lv{pool[0][1]}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => addTargetAndScroll(pool[0][0])}>
                    {t("drift.setTarget")}
                  </button>
                </div>
              ) : (
                <>
                  <div className="drift-top-skills">
                    {pool.slice(0, 3).map(([id, , weight]) => (
                      <span key={id} className="chip skill">
                        {skillById.get(id)?.name ?? id}{stone.weightUnknown ? "" : ` ${formatPercent(weight / totalWeight)}`}
                      </span>
                    ))}
                    <span className="drift-top-note">{stone.weightUnknown ? t("drift.weightUnknownNote") : t("drift.top3Note")}</span>
                  </div>
                  {matchedSkills.length > 0 && (
                    <div className="source-line">
                      {t("drift.matchedSkills", { names: matchedSkills.map(([id]) => skillById.get(id)?.name ?? id).join("、") })}
                    </div>
                  )}
                  <button
                    className="btn btn-ghost btn-sm drift-expand"
                    onClick={() => {
                      clearHighlight();
                      setExpandedId(expanded ? null : stone.id);
                    }}
                    aria-expanded={expanded}
                  >
                    {expanded ? t("drift.collapsePool") : t("drift.expandPool", { count: stone.skills.length })}
                  </button>
                  {expanded && (
                    <div className="drift-pool">
                      {pool.map(([id, level, weight]) => {
                        const probability = weight / totalWeight;
                        const isTarget = targetIds.includes(id);
                        return (
                          <button
                            key={`${id}-${level}`}
                            className={`drift-pool-row ${isTarget ? "target" : ""}`}
                            onClick={() => addTargetAndScroll(id)}
                            title={t("drift.poolRowTitle")}
                          >
                            <span className="drift-pool-name">
                              {skillById.get(id)?.name ?? id} Lv{level}
                              {isTarget && <span className="chip drift-badge-best">{t("drift.targetBadge")}</span>}
                            </span>
                            <span className="drift-pool-bar">
                              <span style={{ width: `${stone.weightUnknown ? 0 : Math.max(4, (weight / pool[0][2]) * 100)}%` }} />
                            </span>
                            <b>{stone.weightUnknown ? "—" : formatPercent(probability)}</b>
                          </button>
                        );
                      })}
                      <p className="drift-note">{t("drift.poolNote")}</p>
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>

      {visibleStones.length === 0 && <div className="empty-hint">{t("drift.empty")}</div>}
    </div>
  );
}
