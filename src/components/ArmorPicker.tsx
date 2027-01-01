import { useMemo, useState } from "react";
import Modal from "./Modal";
import { compareReleaseOrder, monsterSearchText, seriesIcon, thumb } from "../lib/ui";
import type { ArmorPiece, GameData } from "../types";
import { useI18n } from "../lib/i18n";

interface Props {
  data: GameData;
  part: string;
  currentId: string | null;
  onSelect: (id: string) => void;
  onRemove: () => void;
  onClose: () => void;
}

export default function ArmorPicker({ data, part, currentId, onSelect, onRemove, onClose }: Props) {
  const { locale, t } = useI18n();
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState("ALL");
  const [slot, setSlot] = useState("ALL");

  const monsters = useMemo(() => new Map(data.monsters.map((monster) => [monster.id, monster])), [data.monsters]);
  const partName = data.armorParts.find((entry) => entry.id === part)?.name ?? part;
  const pool = useMemo(() => data.armor.filter((piece) => piece.part === part), [data.armor, part]);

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
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], locale === "en" ? "en" : locale === "ja" ? "ja" : "zh-Hant"));
  }, [data.skills, locale, pool]);

  const topGrade = (piece: ArmorPiece) => piece.grades[piece.grades.length - 1];

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pool.filter((piece) => {
      if (slot !== "ALL" && topGrade(piece).slots !== Number(slot)) return false;
      if (skill !== "ALL" && !piece.grades.some((grade) => grade.skills.some(([id]) => id === skill))) return false;
      if (!needle) return true;
      return (
        piece.name.toLowerCase().includes(needle) ||
        piece.seriesName.toLowerCase().includes(needle) ||
        monsterSearchText(monsters, piece.series).includes(needle) ||
        (piece.aliases ?? "").toLowerCase().includes(needle)
      );
    }).sort(compareReleaseOrder);
  }, [monsters, pool, query, skill, slot]);

  const skillName = (id: string) => data.skills.find((entry) => entry.id === id)?.name ?? id;

  return (
    <Modal
      title={t("armorPicker.title", { part: partName })}
      onClose={onClose}
      actions={
        currentId ? (
          <button className="btn btn-ghost btn-sm" onClick={onRemove}>
            {t("common.remove")}
          </button>
        ) : undefined
      }
    >
      <div className="filters armor-picker-filters">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder={t("armorPicker.placeholder")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select value={skill} onChange={(event) => setSkill(event.target.value)}>
          <option value="ALL">{t("armorPicker.allSkills")}</option>
          {skillOptions.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select value={slot} onChange={(event) => setSlot(event.target.value)}>
          <option value="ALL">{t("armorPicker.anySlots")}</option>
          <option value="0">{t("armorPicker.noSlots")}</option>
          <option value="1">{t("armorPicker.slots1")}</option>
          <option value="2">{t("armorPicker.slots2")}</option>
        </select>
      </div>

      <div className="result-count">{t("armorPicker.count", { count: results.length, part: partName })}</div>

      <div className="pick-grid">
        {results.map((piece) => {
          const top = topGrade(piece);
          return (
            <button
              key={piece.id}
              className={`pick-item ${currentId === piece.id ? "selected" : ""}`}
              onClick={() => onSelect(piece.id)}
            >
              <img src={thumb(seriesIcon(monsters, piece.series, piece.image), 120)} alt="" loading="lazy" />
              <span style={{ minWidth: 0 }}>
                <span className="pick-name">{piece.name}</span>
                <span className="pick-meta">
                  <span>{piece.seriesName}</span>
                  <span className="chip muted">{t("armorPicker.defenseChip", { grade: top.g, defense: top.def[top.def.length - 1] })}</span>
                </span>
                <span className="pick-meta">
                  {top.skills.length === 0 && <span className="chip muted">{t("common.noSkill")}</span>}
                  {top.skills.map(([id, level]) => (
                    <span key={id} className="chip skill">
                      {skillName(id)} Lv{level}
                    </span>
                  ))}
                  {top.slots > 0 && <span className="chip">{t("armorPicker.slotChip", { count: top.slots })}</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {results.length === 0 && <div className="empty-hint">{t("armorPicker.empty")}</div>}
    </Modal>
  );
}
