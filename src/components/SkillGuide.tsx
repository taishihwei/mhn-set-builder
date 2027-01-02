import { useEffect, useMemo, useRef, useState } from "react";
import type { GameData } from "../types";
import { useI18n } from "../lib/i18n";
import { clearEntityParam, parseEntityParam, pinFirst } from "../lib/deepLink";

interface Props {
  data: GameData;
}

export default function SkillGuide({ data }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  // Landing-page deep link (?skill=<id>): pin + highlight that skill until
  // the visitor searches or switches category themselves.
  const [highlightId, setHighlightId] = useState<string | null>(() =>
    parseEntityParam(
      window.location.search,
      "skill",
      data.skills.map((skill) => skill.id),
    ),
  );
  const highlightRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (highlightId) highlightRef.current?.scrollIntoView({ block: "start" });
    // Only on arrival; clearing the highlight must not scroll again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearHighlight = () => {
    if (!highlightId) return;
    setHighlightId(null);
    clearEntityParam("skill");
  };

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
    const filtered = data.skills.filter((skill) => {
      if (category !== "ALL" && skill.category !== category) return false;
      if (!needle) return true;
      return (
        skill.name.toLowerCase().includes(needle) ||
        (skill.aliases ?? "").toLowerCase().includes(needle) ||
        skill.levels.some((level) => level.desc.toLowerCase().includes(needle))
      );
    });
    return pinFirst(filtered, highlightId);
  }, [category, data.skills, highlightId, query]);

  return (
    <div>
      <div className="page-intro">
        <h1>{t("skills.title")}</h1>
        <p>{t("skills.intro", { count: data.skills.length })}</p>
      </div>

      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder={t("skills.placeholder")}
          value={query}
          onChange={(event) => {
            clearHighlight();
            setQuery(event.target.value);
          }}
        />
      </div>

      <div className="tabs">
        <button
          className={category === "ALL" ? "active" : ""}
          onClick={() => {
            clearHighlight();
            setCategory("ALL");
          }}
        >
          {t("common.all")}
        </button>
        {data.skillCategories.map((entry) => (
          <button
            key={entry.id}
            className={category === entry.id ? "active" : ""}
            onClick={() => {
              clearHighlight();
              setCategory(entry.id);
            }}
          >
            {entry.name}
          </button>
        ))}
      </div>

      <div className="result-count">{t("skills.count", { count: results.length })}</div>

      <div className="skill-grid">
        {results.map((skill) => {
          const source = sources.get(skill.id);
          const armor = source?.armor ?? [];
          return (
            <article
              key={skill.id}
              ref={skill.id === highlightId ? highlightRef : undefined}
              className={`card skill-card${skill.id === highlightId ? " deep-link-highlight" : ""}`}
            >
              <div className="skill-card-head">
                <h3>{skill.name}</h3>
                <span className="chip muted">{t("skills.maxLevel", { max: skill.max })}</span>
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
                  ? `${t("skills.armorSource", { names: armor.slice(0, 6).join("、") })}${armor.length > 6 ? t("skills.armorSourceMore", { count: armor.length }) : ""}`
                  : t("skills.armorSourceNone")}
                {source && source.weapons > 0 ? t("skills.weaponSource", { count: source.weapons }) : ""}
              </div>
            </article>
          );
        })}
      </div>

      {results.length === 0 && <div className="empty-hint">{t("skills.empty")}</div>}
    </div>
  );
}
