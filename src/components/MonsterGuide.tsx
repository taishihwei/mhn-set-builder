import { useMemo, useState } from "react";
import Modal from "./Modal";
import { elementIcon, elementStyle, thumb } from "../lib/ui";
import type { ElementCode, GameData, Monster } from "../types";

interface Props {
  data: GameData;
  onTarget: (id: string) => void;
}

export default function MonsterGuide({ data, onTarget }: Props) {
  const [query, setQuery] = useState("");
  const [weakness, setWeakness] = useState("ALL");
  const [selected, setSelected] = useState<Monster | null>(null);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.monsters.filter((monster) => {
      if (weakness !== "ALL" && !monster.weakness.includes(weakness as ElementCode)) return false;
      if (!needle) return true;
      return monster.name.toLowerCase().includes(needle) || monster.species.includes(needle);
    });
  }, [data.monsters, query, weakness]);

  return (
    <div>
      <div className="page-intro">
        <h1>魔物圖鑑</h1>
        <p>依弱點屬性篩選魔物，查看可破壞部位與素材，決定這趟狩獵該帶哪套裝備。</p>
      </div>

      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="搜尋魔物名稱…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="tabs">
        <button className={weakness === "ALL" ? "active" : ""} onClick={() => setWeakness("ALL")}>
          全部（{data.monsters.length}）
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
              弱點 <img className="monster-element-icon" src={elementIcon(code)} alt={info.name} />（{count}）
            </button>
          );
        })}
      </div>

      <div className="result-count">共 {results.length} 隻魔物</div>

      <div className="monster-grid">
        {results.map((monster) => (
          <button key={monster.id} className="monster-card" onClick={() => setSelected(monster)}>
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
                {monster.weakness.length === 0 && <span className="chip muted">無弱點</span>}
              </div>
            </div>
          </button>
        ))}
      </div>

      {results.length === 0 && <div className="empty-hint">沒有符合條件的魔物。</div>}

      {selected && (
        <Modal
          title={selected.name}
          onClose={() => setSelected(null)}
          actions={
            <button className="btn btn-primary btn-sm" onClick={() => onTarget(selected.id)}>
              設為狩獵目標
            </button>
          }
        >
          <div className="monster-detail">
            <div>
              <div className="monster-detail-hero">
                <img src={thumb(selected.cover, 800)} alt={selected.name} />
                <div className="hero-name">
                  <h2>{selected.name}</h2>
                  <p>
                    {selected.species}・{selected.size}
                    {selected.release ? `・${selected.release} 登場` : ""}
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
                  <h3 style={{ fontSize: 14, margin: "16px 0 6px", color: "var(--gold)" }}>狩獵提示</h3>
                  <p className="prose">{selected.tips}</p>
                </>
              )}
            </div>

            <div className="info-list">
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>弱點屬性</dt>
                <dd>
                  {selected.weakness.map((code) => (
                    <span key={code} className="chip weakness monster-element-chip" style={elementStyle(data.elements[code].color)} title={data.elements[code].name} aria-label={data.elements[code].name}>
                      <img src={elementIcon(code)} alt={data.elements[code].name} />
                    </span>
                  ))}
                  {selected.weakness.length === 0 && <span className="chip muted">無</span>}
                </dd>
              </dl>
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>攻擊屬性</dt>
                <dd>
                  {selected.element.map((code) => (
                    <span key={code} className="chip element monster-element-chip" style={elementStyle(data.elements[code].color)} title={data.elements[code].name} aria-label={data.elements[code].name}>
                      <img src={elementIcon(code)} alt={data.elements[code].name} />
                    </span>
                  ))}
                  {selected.element.length === 0 && <span className="chip muted">無屬性</span>}
                </dd>
              </dl>
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>出現區域</dt>
                <dd>{selected.habitat.join("、") || "—"}</dd>
              </dl>
              <dl className="info-row" style={{ margin: 0 }}>
                <dt>可破壞部位</dt>
                <dd>
                  {selected.parts.map((part) => (
                    <span key={part.name} className="chip">
                      {part.name}
                      {part.break === "SEVER_ONLY" ? "（切斷）" : part.break === "BLUNT_ONLY" ? "（打擊）" : ""}
                    </span>
                  ))}
                  {selected.parts.length === 0 && <span className="chip muted">無</span>}
                </dd>
              </dl>
              <div>
                <h3 style={{ fontSize: 14, marginBottom: 8, color: "var(--gold)" }}>可獲得素材</h3>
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
