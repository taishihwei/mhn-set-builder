import { useMemo, useState } from "react";
import Modal from "./Modal";
import { thumb } from "../lib/ui";
import type { ArmorPiece, GameData } from "../types";

interface Props {
  data: GameData;
  part: string;
  currentId: string | null;
  onSelect: (id: string) => void;
  onRemove: () => void;
  onClose: () => void;
}

export default function ArmorPicker({ data, part, currentId, onSelect, onRemove, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [series, setSeries] = useState("ALL");
  const [skill, setSkill] = useState("ALL");
  const [slot, setSlot] = useState("ALL");

  const partName = data.armorParts.find((entry) => entry.id === part)?.name ?? part;
  const pool = useMemo(() => data.armor.filter((piece) => piece.part === part), [data.armor, part]);

  const seriesOptions = useMemo(() => {
    const seen = new Map<string, string>();
    pool.forEach((piece) => seen.set(piece.series, piece.seriesName));
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
  }, [pool]);

  const skillOptions = useMemo(() => {
    const seen = new Map<string, string>();
    pool.forEach((piece) =>
      piece.grades.forEach((grade) =>
        grade.skills.forEach(([id]) => {
          const found = data.skills.find((entry) => entry.id === id);
          if (found) seen.set(id, found.name);
        }),
      ),
    );
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
  }, [data.skills, pool]);

  const topGrade = (piece: ArmorPiece) => piece.grades[piece.grades.length - 1];

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pool.filter((piece) => {
      if (series !== "ALL" && piece.series !== series) return false;
      if (slot !== "ALL" && topGrade(piece).slots !== Number(slot)) return false;
      if (skill !== "ALL" && !piece.grades.some((grade) => grade.skills.some(([id]) => id === skill))) return false;
      if (!needle) return true;
      return piece.name.toLowerCase().includes(needle) || piece.seriesName.toLowerCase().includes(needle);
    });
  }, [pool, query, series, skill, slot]);

  const skillName = (id: string) => data.skills.find((entry) => entry.id === id)?.name ?? id;

  return (
    <Modal
      title={`選擇${partName}防具`}
      onClose={onClose}
      actions={
        currentId ? (
          <button className="btn btn-ghost btn-sm" onClick={onRemove}>
            卸下
          </button>
        ) : undefined
      }
    >
      <div className="filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="搜尋防具或系列名稱…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select value={series} onChange={(event) => setSeries(event.target.value)}>
          <option value="ALL">全部系列</option>
          {seriesOptions.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select value={skill} onChange={(event) => setSkill(event.target.value)}>
          <option value="ALL">全部技能</option>
          {skillOptions.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select value={slot} onChange={(event) => setSlot(event.target.value)}>
          <option value="ALL">不限鑲嵌槽</option>
          <option value="0">無鑲嵌槽</option>
          <option value="1">1 個鑲嵌槽</option>
          <option value="2">2 個鑲嵌槽</option>
        </select>
      </div>

      <div className="result-count">共 {results.length} 件{partName}防具</div>

      <div className="pick-grid">
        {results.map((piece) => {
          const top = topGrade(piece);
          return (
            <button
              key={piece.id}
              className={`pick-item ${currentId === piece.id ? "selected" : ""}`}
              onClick={() => onSelect(piece.id)}
            >
              <img src={thumb(piece.image, 120)} alt="" loading="lazy" />
              <span style={{ minWidth: 0 }}>
                <span className="pick-name">{piece.name}</span>
                <span className="pick-meta">
                  <span>{piece.seriesName}</span>
                  <span className="chip muted">G{top.g} 防禦 {top.def[top.def.length - 1]}</span>
                </span>
                <span className="pick-meta">
                  {top.skills.length === 0 && <span className="chip muted">無技能</span>}
                  {top.skills.map(([id, level]) => (
                    <span key={id} className="chip skill">
                      {skillName(id)} Lv{level}
                    </span>
                  ))}
                  {top.slots > 0 && <span className="chip">鑲嵌槽 {top.slots}</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {results.length === 0 && <div className="empty-hint">沒有符合條件的防具，試著放寬篩選。</div>}
    </Modal>
  );
}
