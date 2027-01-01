import { useMemo, useState } from "react";
import Modal from "./Modal";
import { elementIcon, elementStyle, thumb } from "../lib/ui";
import type { ElementCode, GameData, Monster } from "../types";
import { useI18n } from "../lib/i18n";
import { DROP_PARTS } from "../lib/dropParts";

interface Props {
  data: GameData;
}

export default function MonsterGuide({ data }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [weakness, setWeakness] = useState("ALL");
  const [sort, setSort] = useState<"newest" | "debut">("newest");
  const [selected, setSelected] = useState<Monster | null>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("monster");
    return data.monsters.find((monster) => monster.id === fromUrl) ?? null;
  });

  const choose = (monster: Monster | null) => {
    setSelected(monster);
    const url = new URL(window.location.href);
    if (monster) url.searchParams.set("monster", monster.id);
    else url.searchParams.delete("monster");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const byNewest = useMemo(
    () =>
      [...data.monsters].sort(
        (a, b) => (b.release ?? "").localeCompare(a.release ?? "") || b.order - a.order,
      ),
    [data.monsters],
  );
  const latest = byNewest.slice(0, 8);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = data.monsters.filter((monster) => {
      if (weakness !== "ALL" && !monster.weakness.includes(weakness as ElementCode)) return false;
      if (!needle) return true;
      return (
        monster.name.toLowerCase().includes(needle) ||
        monster.species.toLowerCase().includes(needle) ||
        (monster.aliases ?? "").toLowerCase().includes(needle)
      );
    });
    if (sort === "newest") {
      const rank = new Map(byNewest.map((monster, index) => [monster.id, index]));
      filtered.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    }
    return filtered;
  }, [data.monsters, query, weakness, sort, byNewest]);

  return (
    <div>
      <div className="page-intro">
        <h1>{t("monsters.title")}</h1>
        <p>{t("monsters.intro")}</p>
      </div>

      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder={t("monsters.placeholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="monster-latest">
        <span className="monster-latest-label">{t("monsters.latest")}</span>
        <div className="monster-latest-chips">
          {latest.map((monster) => (
            <button key={monster.id} className="chip monster-latest-chip" onClick={() => choose(monster)}>
              {monster.name}
            </button>
          ))}
        </div>
      </div>

      <div className="tabs">
        <button className={weakness === "ALL" ? "active" : ""} onClick={() => setWeakness("ALL")}>
          {t("monsters.allCount", { count: data.monsters.length })}
        </button>
        {Object.entries(data.elements).filter(([code]) => code !== "NO_ELEMENT").map(([code, info]) => {
          const count = data.monsters.filter((monster) => monster.weakness.includes(code as ElementCode)).length;
          if (count === 0) return null;
          return (
            <button
              key={code}
              className={weakness === code ? "active" : ""}
              style={elementStyle(info.color)}
              onClick={() => setWeakness(code)}
            >
              {t("monsters.weaknessTab")} <img className="monster-element-icon" src={elementIcon(code)} alt={info.name} />（{count}）
            </button>
          );
        })}
      </div>

      <div className="monster-list-head">
        <div className="result-count">{t("monsters.count", { count: results.length })}</div>
        <div className="monster-sort">
          <button className={sort === "newest" ? "active" : ""} onClick={() => setSort("newest")}>
            {t("monsters.sortNewest")}
          </button>
          <button className={sort === "debut" ? "active" : ""} onClick={() => setSort("debut")}>
            {t("monsters.sortDebut")}
          </button>
        </div>
      </div>

      <div className="monster-grid">
        {results.map((monster) => (
          <button key={monster.id} className="monster-card" onClick={() => choose(monster)}>
            <div className="monster-cover">
              <img src={thumb(monster.cover, 480)} alt={monster.name} loading="lazy" />
            </div>
            <div className="monster-info">
              <strong>{monster.name}</strong>
              <span>
                {monster.species}・{monster.size}
              </span>
              <div className="monster-weak">
                {monster.weakness.map((code) => (
                  <span key={code} className="chip weakness monster-element-chip" style={elementStyle(data.elements[code].color)} title={data.elements[code].name} aria-label={data.elements[code].name}>
                    <img src={elementIcon(code)} alt={data.elements[code].name} />
                  </span>
                ))}
                {monster.weakness.length === 0 && <span className="chip muted">{t("monsters.noWeakness")}</span>}
              </div>
            </div>
          </button>
        ))}
      </div>

      {results.length === 0 && <div className="empty-hint">{t("monsters.empty")}</div>}

      {selected && (
        <Modal
          title={selected.name}
          onClose={() => choose(null)}
        >
          <div className="monster-detail">
            <div>
              <div className="monster-detail-hero">
                <img src={thumb(selected.cover, 800)} alt={selected.name} />
                <div className="hero-name">
                  <h2>{selected.name}</h2>
                  <p>
                    {selected.species}・{selected.size}
                    {selected.release ? `・${t("monsters.debut", { date: selected.release })}` : ""}
                  </p>
                </div>
              </div>
              {selected.description && (
                <p className="prose" style={{ marginTop: 14 }}>
                  {selected.description}
                </p>
              )}
              {selected.tips && (
                <>
                  <h3 style={{ fontSize: 14, margin: "16px 0 6px", color: "var(--gold)" }}>{t("monsters.tips")}</h3>
                  <p className="prose">{selected.tips}</p>
                </>
              )}
            </div>

            <div className="info-list">
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>{t("monsters.weakness")}</dt>
                <dd>
                  {selected.weakness.map((code) => (
                    <span key={code} className="chip weakness monster-element-chip" style={elementStyle(data.elements[code].color)} title={data.elements[code].name} aria-label={data.elements[code].name}>
                      <img src={elementIcon(code)} alt={data.elements[code].name} />
                    </span>
                  ))}
                  {selected.weakness.length === 0 && <span className="chip muted">{t("common.none")}</span>}
                </dd>
              </dl>
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>{t("monsters.attackElement")}</dt>
                <dd>
                  {selected.element.map((code) => (
                    <span key={code} className="chip element monster-element-chip" style={elementStyle(data.elements[code].color)} title={data.elements[code].name} aria-label={data.elements[code].name}>
                      <img src={elementIcon(code)} alt={data.elements[code].name} />
                    </span>
                  ))}
                  {selected.element.length === 0 && <span className="chip muted">{t("common.noElement")}</span>}
                </dd>
              </dl>
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>{t("monsters.habitat")}</dt>
                <dd>{selected.habitat.join("、") || "—"}</dd>
              </dl>
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>{t("monsters.breakableParts")}</dt>
                <dd>
                  {selected.parts.map((part, index) => {
                    const focus = DROP_PARTS[selected.id];
                    const isKey =
                      (focus?.[6]?.includes(index) ?? false) || (focus?.[5]?.includes(index) ?? false);
                    return (
                      <span key={part.name} className={isKey ? "chip key-part" : "chip"}>
                        {part.name}
                        {part.break === "SEVER_ONLY" ? t("monsters.severOnly") : part.break === "BLUNT_ONLY" ? t("monsters.bluntOnly") : ""}
                      </span>
                    );
                  })}
                  {selected.parts.length === 0 && <span className="drop-note">{t("monsters.noBreakParts")}</span>}
                </dd>
              </dl>
              <div>
                <h3 style={{ fontSize: 14, marginBottom: 8, color: "var(--gold)" }}>{t("monsters.materials")}</h3>
                {DROP_PARTS[selected.id] && (
                  <div className="drop-focus">
                    <div className="drop-focus-title">{t("monsters.dropFocus")}</div>
                    {([6, 5, 4, 3, 2] as const)
                      .filter((rarity) => DROP_PARTS[selected.id]?.[rarity]?.length)
                      .map((rarity) => (
                        <div key={rarity} className="drop-focus-row">
                          <span className={rarity >= 5 ? "drop-rare key" : "drop-rare"}>RARE{rarity}</span>
                          <span className="drop-parts">
                            {DROP_PARTS[selected.id]![rarity]!.map((index) => (
                              <span key={index} className={rarity >= 5 ? "chip key-part" : "chip"}>
                                {selected.parts[index]?.name}
                              </span>
                            ))}
                          </span>
                          {rarity < 6 && (
                            <span className="drop-items">
                              {selected.items
                                .filter((item) => item.rarity === rarity)
                                .map((item) => item.name)
                                .join("、")}
                            </span>
                          )}
                        </div>
                      ))}
                    <p className="drop-note">{t("monsters.dropNote")}</p>
                  </div>
                )}
                <div className="item-grid">
                  {selected.items.map((item) => (
                    <div key={item.name} className="item-chip">
                      <img src={thumb(item.image, 60)} alt="" loading="lazy" />
                      <span>
                        {item.name}
                        <br />
                        <em>RARE{item.rarity}</em>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
