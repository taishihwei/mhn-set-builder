import { useMemo, useState } from "react";
import Modal from "./Modal";
import { elementStyle, thumb, weaponTypeIcon } from "../lib/ui";
import type { GameData } from "../types";

interface Props {
  data: GameData;
  currentId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export default function WeaponPicker({ data, currentId, onSelect, onClose }: Props) {
  const [type, setType] = useState("ALL");
  const [query, setQuery] = useState("");
  const [series, setSeries] = useState("ALL");
  const [element, setElement] = useState("ALL");
  const skillName = (id: string) => data.skills.find((skill) => skill.id === id)?.name ?? id;

  const seriesOptions = useMemo(() => {
    const pool = type === "ALL" ? data.weapons : data.weapons.filter((weapon) => weapon.type === type);
    const seen = new Map<string, string>();
    pool.forEach((weapon) => seen.set(weapon.series, weapon.seriesName));
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
  }, [data.weapons, type]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.weapons.filter((weapon) => {
      if (type !== "ALL" && weapon.type !== type) return false;
      if (series !== "ALL" && weapon.series !== series) return false;
      if (element !== "ALL" && weapon.element !== element) return false;
      if (!needle) return true;
      return (
        weapon.name.toLowerCase().includes(needle) ||
        weapon.seriesName.toLowerCase().includes(needle) ||
        weapon.grades.some((grade) => grade.name.toLowerCase().includes(needle))
      );
    });
  }, [data.weapons, element, query, series, type]);

  return (
    <Modal title="選擇武器" onClose={onClose}>
      <div className="tabs weapon-picker-tabs">
        <button className={type === "ALL" ? "active" : ""} onClick={() => setType("ALL")}>
          全部
        </button>
        {data.weaponTypes.map((entry) => (
          <button key={entry.id} className={type === entry.id ? "active" : ""} onClick={() => setType(entry.id)}>
            <img className="weapon-type-icon" src={weaponTypeIcon(entry.id)} alt="" aria-hidden="true" />
            {entry.name}
          </button>
        ))}
      </div>

      <div className="filters weapon-picker-filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="搜尋武器或系列名稱…"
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
        <select value={element} onChange={(event) => setElement(event.target.value)}>
          <option value="ALL">全部屬性</option>
          {Object.entries(data.elements).map(([code, info]) => (
            <option key={code} value={code}>
              {info.name}
            </option>
          ))}
        </select>
      </div>

      <div className="result-count">共 {results.length} 把武器</div>

      <div className="pick-grid weapon-picker-grid">
        {results.map((weapon) => {
          const elementInfo = data.elements[weapon.element];
          const highestGrade = weapon.grades[weapon.grades.length - 1];
          return (
            <button
              key={weapon.id}
              className={`pick-item ${currentId === weapon.id ? "selected" : ""}`}
              onClick={() => onSelect(weapon.id)}
            >
              <img src={thumb(weapon.image, 120)} alt="" loading="lazy" />
              <span style={{ minWidth: 0 }}>
                <span className="pick-name">{weapon.name}</span>
                <span className="pick-meta">
                  <span className="chip element" style={elementStyle(elementInfo.color)}>
                    {elementInfo.name}
                  </span>
                  {highestGrade.skills.map(([id, level]) => (
                    <span className="chip" key={id}>
                      {skillName(id)} Lv{level}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {results.length === 0 && <div className="empty-hint">沒有符合條件的武器，試著放寬篩選。</div>}
    </Modal>
  );
}
