import { useMemo, useState } from "react";
import type { GameData } from "../types";

interface Props {
  data: GameData;
}

export default function SkillGuide({ data }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");

  const sources = useMemo(() => {
    const map = new Map<string, { armor: string[]; weapons: number }>();
    data.skills.forEach((skill) => map.set(skill.id, { armor: [], weapons: 0 }));
    data.armor.forEach((piece) => {
      const seen = new Set<string>();
      piece.grades.forEach((grade) =>
        grade.skills.forEach(([id]) => {
          if (!seen.has(id)) {
            seen.add(id);
            map.get(id)?.armor.push(piece.name);
          }
        }),
      );
    });
    data.weapons.forEach((weapon) => {
      const seen = new Set<string>();
      weapon.grades.forEach((grade) =>
        grade.skills.forEach(([id]) => {
          if (!seen.has(id)) {
            seen.add(id);
            const entry = map.get(id);
            if (entry) entry.weapons += 1;
          }
        }),
      );
    });
    return map;
  }, [data]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.skills.filter((skill) => {
      if (category !== "ALL" && skill.category !== category) return false;
      if (!needle) return true;
      return skill.name.toLowerCase().includes(needle) || skill.levels.some((level) => level.desc.toLowerCase().includes(needle));
    });
  }, [category, data.skills, query]);

  return (
    <div>
      <div className="page-intro">
        <h1>技能一覽</h1>
        <p>共 {data.skills.length} 個技能，含各等級效果與可習得此技能的防具。</p>
      </div>

      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="搜尋技能名稱或效果，例如：攻擊力、會心率…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="tabs">
        <button className={category === "ALL" ? "active" : ""} onClick={() => setCategory("ALL")}>
          全部
        </button>
        {data.skillCategories.map((entry) => (
          <button key={entry.id} className={category === entry.id ? "active" : ""} onClick={() => setCategory(entry.id)}>
            {entry.name}
          </button>
        ))}
      </div>

      <div className="result-count">共 {results.length} 個技能</div>

      <div className="skill-grid">
        {results.map((skill) => {
          const source = sources.get(skill.id);
          const armor = source?.armor ?? [];
          return (
            <article key={skill.id} className="card skill-card">
              <div className="skill-card-head">
                <h3>{skill.name}</h3>
                <span className="chip muted">最大 Lv{skill.max}</span>
              </div>
              <div>
                {skill.levels.map((level) => (
                  <div key={level.lv} className="level-line">
                    <b>Lv{level.lv}</b>
                    <span>{level.desc}</span>
                  </div>
                ))}
              </div>
              <div className="source-line">
                {armor.length > 0
                  ? `防具：${armor.slice(0, 6).join("、")}${armor.length > 6 ? ` 等 ${armor.length} 件` : ""}`
                  : "防具：無（僅能透過漂移鑲嵌或武器取得）"}
                {source && source.weapons > 0 ? `｜武器：${source.weapons} 把` : ""}
              </div>
            </article>
          );
        })}
      </div>

      {results.length === 0 && <div className="empty-hint">找不到符合的技能。</div>}
    </div>
  );
}
