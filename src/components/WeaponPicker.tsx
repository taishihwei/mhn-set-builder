import { useMemo, useState } from "react";
import Modal from "./Modal";
import { elementIcon, elementStyle, thumb, weaponTypeIcon } from "../lib/ui";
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
  const [element, setElement] = useState("ALL");
  const skillName = (id: string) => data.skills.find((skill) => skill.id === id)?.name ?? id;

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.weapons.filter((weapon) => {
      if (type !== "ALL" && weapon.type !== type) return false;
      if (element !== "ALL" && weapon.element !== element) return false;
      if (!needle) return true;
      return (
        weapon.name.toLowerCase().includes(needle) ||
        weapon.seriesName.toLowerCase().includes(needle) ||
        weapon.grades.some((grade) => grade.name.toLowerCase().includes(needle))
      );
    });
  }, [data.weapons, element, query, type]);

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
        <div className="element-filter-tabs" role="group" aria-label="屬性篩選">
          <button className={element === "ALL" ? "active" : ""} type="button" onClick={() => setElement("ALL")}>
            全部屬性
          </button>
          {Object.entries(data.elements)
            .filter(([code]) => code !== "NO_ELEMENT")
            .map(([code, info]) => (
              <button
                className={element === code ? "active" : ""}
                type="button"
                key={code}
                onClick={() => setElement(code)}
                title={info.name}
                aria-label={info.name}
              >
                <img src={elementIcon(code)} alt="" aria-hidden="true" />
                <span>{info.short}</span>
              </button>
            ))}
        </div>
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
                    {weapon.element !== "NO_ELEMENT" && <img className="element-icon" src={elementIcon(weapon.element)} alt="" aria-hidden="true" />}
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
