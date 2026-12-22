import { useMemo, useRef, useState } from "react";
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

interface Props {
  data: GameData;
}

type StoneCategory = "ALL" | "COLORED" | "PURE";

const isPure = (stone: Driftstone) => stone.name.includes("純石");

export default function DriftGuide({ data }: Props) {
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const calculatorRef = useRef<HTMLElement>(null);

  const matchingSkills = useMemo(() => {
    const needle = skillQuery.trim().toLowerCase();
    if (!needle) return [];
    return data.skills
      .filter(
        (skill) =>
          driftSkillIds.has(skill.id) &&
          !targetIds.includes(skill.id) &&
          skill.name.toLowerCase().includes(needle),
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
        .sort((a, b) => b.probability - a.probability || a.stone.name.localeCompare(b.stone.name, "zh-Hant")),
    [data.driftstones, targetIds],
  );

  const coloredCount = data.driftstones.filter((stone) => !isPure(stone)).length;
  const pureCount = data.driftstones.length - coloredCount;

  const visibleStones = useMemo(() => {
    const needle = stoneQuery.trim().toLowerCase();
    return data.driftstones.filter((stone) => {
      if (category === "COLORED" && isPure(stone)) return false;
      if (category === "PURE" && !isPure(stone)) return false;
      if (!needle) return true;
      if (stone.name.toLowerCase().includes(needle)) return true;
      return stone.skills.some(([id]) => skillById.get(id)?.name.toLowerCase().includes(needle));
    });
  }, [category, data.driftstones, skillById, stoneQuery]);

  const clampAttempts = (value: number) =>
    setAttempts(Number.isFinite(value) ? Math.min(999, Math.max(1, Math.floor(value))) : 1);

  return (
    <div>
      <div className="page-intro">
        <h1>漂流石圖鑑</h1>
        <p>
          共 {data.driftstones.length} 種漂流石（彩色漂流石 {coloredCount} 種、漂流純石 {pureCount} 種），
          可鑲嵌 {driftSkillIds.size} 種技能。機率依官方資料權重換算。
        </p>
      </div>

      <section ref={calculatorRef} className="card drift-calc" aria-label="漂流石期望值計算">
        <div className="drift-calc-head">
          <h2>期望值計算</h2>
          <span className="chip muted">可複選，計算抽中任一目標技能的機率</span>
        </div>

        <div className="filters">
          <input
            className="search-input"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            placeholder="搜尋想熔的技能，例如：鬥氣活性、看破、連擊…"
            value={skillQuery}
            onChange={(event) => setSkillQuery(event.target.value)}
          />
        </div>

        {skillQuery.trim() && (
          <div className="drift-match-list">
            {matchingSkills.map((skill) => (
              <button key={skill.id} className="drift-match-item" onClick={() => addTarget(skill.id)}>
                <span className="drift-match-name">{skill.name}</span>
                <span className="chip skill">最高機率 {formatPercent(bestProbability(skill.id))}</span>
                <span className="drift-match-add">＋加入目標</span>
              </button>
            ))}
            {matchingSkills.length === 0 && <div className="empty-hint">找不到可透過漂流石取得的技能。</div>}
          </div>
        )}

        <div className="drift-targets">
          <span className="drift-targets-label">目標技能</span>
          {targetIds.length === 0 && <span className="drift-targets-empty">尚未選擇，請先搜尋並加入技能。</span>}
          {targetIds.map((id) => (
            <button
              key={id}
              className="drift-target-chip"
              onClick={() => setTargetIds((current) => current.filter((entry) => entry !== id))}
              aria-label={`移除目標技能 ${skillById.get(id)?.name ?? id}`}
            >
              {skillById.get(id)?.name ?? id}
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>

        <div className="drift-attempts">
          <span className="drift-targets-label">熔鍊次數</span>
          <div className="level-stepper drift-stepper">
            <button onClick={() => clampAttempts(attempts - 1)} disabled={attempts <= 1} aria-label="減少熔鍊次數">
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              value={attempts}
              onChange={(event) => clampAttempts(Number(event.target.value))}
              aria-label="熔鍊次數"
            />
            <button onClick={() => clampAttempts(attempts + 1)} disabled={attempts >= 999} aria-label="增加熔鍊次數">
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
            aria-label="熔鍊次數滑桿"
          />
        </div>

        {targetIds.length > 0 && rows.length === 0 && (
          <div className="empty-hint">沒有漂流石可以熔出所選技能。</div>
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
                  {probability >= 1 && <span className="chip drift-badge-guaranteed">必出</span>}
                  {index === 0 && probability < 1 && <span className="chip drift-badge-best">機率最高</span>}
                </div>
                <div className="drift-stats">
                  <div>
                    <span>單次機率</span>
                    <b>{formatPercent(probability)}</b>
                  </div>
                  <div>
                    <span>期望次數</span>
                    <b>{expected === null ? "—" : `約 ${formatAttempts(expected)} 次`}</b>
                  </div>
                  <div>
                    <span>熔 {attempts} 次至少一次</span>
                    <b>{formatPercent(cumulative)}</b>
                  </div>
                  <div>
                    <span>95% 把握需熔</span>
                    <b>{for95 === null ? "—" : `${for95} 次`}</b>
                  </div>
                </div>
                <div
                  className="drift-bar"
                  role="img"
                  aria-label={`熔 ${attempts} 次至少抽中一次的機率 ${formatPercent(cumulative)}`}
                >
                  <span style={{ width: `${Math.min(100, cumulative * 100)}%` }} />
                </div>
              </article>
            );
          })}
        </div>

        <p className="drift-note">
          期望次數是長期平均，不保證熔到該次數就一定抽中；「95% 把握需熔」表示熔滿該次數後，至少抽中一次的機率達
          95%。漂流純石必出指定技能。
        </p>
      </section>

      <h2 className="drift-section-title">全部漂流石</h2>

      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="搜尋漂流石或技能名稱…"
          value={stoneQuery}
          onChange={(event) => setStoneQuery(event.target.value)}
        />
      </div>

      <div className="tabs">
        <button className={category === "ALL" ? "active" : ""} onClick={() => setCategory("ALL")}>
          全部（{data.driftstones.length}）
        </button>
        <button className={category === "COLORED" ? "active" : ""} onClick={() => setCategory("COLORED")}>
          彩色漂流石（{coloredCount}）
        </button>
        <button className={category === "PURE" ? "active" : ""} onClick={() => setCategory("PURE")}>
          漂流純石（{pureCount}）
        </button>
      </div>

      <div className="result-count">共 {visibleStones.length} 種漂流石</div>

      <div className="drift-grid">
        {visibleStones.map((stone) => {
          const pure = isPure(stone);
          const totalWeight = stoneTotalWeight(stone);
          const pool = [...stone.skills].sort((a, b) => b[2] - a[2]);
          const expanded = expandedId === stone.id;
          const needle = stoneQuery.trim().toLowerCase();
          const matchedSkills = needle
            ? pool.filter(([id]) => skillById.get(id)?.name.toLowerCase().includes(needle))
            : [];
          return (
            <article key={stone.id} className="card drift-card">
              <div className="drift-card-head">
                <img src={thumb(stone.image, 80)} alt="" loading="lazy" />
                <h3>{stone.name}</h3>
                <span className="chip muted">{pure ? "必出 1 種技能" : `${stone.skills.length} 種技能`}</span>
              </div>

              {pure ? (
                <div className="drift-pure-skill">
                  <span>{skillById.get(pool[0][0])?.name ?? pool[0][0]} Lv{pool[0][1]}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => addTargetAndScroll(pool[0][0])}>
                    設為目標
                  </button>
                </div>
              ) : (
                <>
                  <div className="drift-top-skills">
                    {pool.slice(0, 3).map(([id, , weight]) => (
                      <span key={id} className="chip skill">
                        {skillById.get(id)?.name ?? id} {formatPercent(weight / totalWeight)}
                      </span>
                    ))}
                    <span className="drift-top-note">機率最高的前 3 種</span>
                  </div>
                  {matchedSkills.length > 0 && (
                    <div className="source-line">
                      符合搜尋：{matchedSkills.map(([id]) => skillById.get(id)?.name ?? id).join("、")}
                    </div>
                  )}
                  <button
                    className="btn btn-ghost btn-sm drift-expand"
                    onClick={() => setExpandedId(expanded ? null : stone.id)}
                    aria-expanded={expanded}
                  >
                    {expanded ? "收合技能池" : `查看全部 ${stone.skills.length} 種技能機率`}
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
                            title="加入期望值計算的目標技能"
                          >
                            <span className="drift-pool-name">
                              {skillById.get(id)?.name ?? id} Lv{level}
                              {isTarget && <span className="chip drift-badge-best">目標</span>}
                            </span>
                            <span className="drift-pool-bar">
                              <span style={{ width: `${Math.max(4, (weight / pool[0][2]) * 100)}%` }} />
                            </span>
                            <b>{formatPercent(probability)}</b>
                          </button>
                        );
                      })}
                      <p className="drift-note">點任一技能可加入上方期望值計算。</p>
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>

      {visibleStones.length === 0 && <div className="empty-hint">找不到符合的漂流石。</div>}
    </div>
  );
}
