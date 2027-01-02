import { useMemo, useState } from "react";
import Modal from "./Modal";
import { formatPercent, meldableSkillMatches, meldableSkills } from "../lib/drift";
import type { ArmorPiece, GameData } from "../types";
import { useI18n } from "../lib/i18n";

interface Props {
  data: GameData;
  piece: ArmorPiece;
  slotIndex: number;
  currentSkill: string | null;
  onSelect: (skillId: string | null) => void;
  onClose: () => void;
}

const CATEGORY_ORDER = ["ATTACK_BOOST", "ELEMENT_BOOST", "BATTLE_ACTION", "DEFENCE_BOOST", "OTHERS"];

export default function DriftPicker({ data, piece, slotIndex, currentSkill, onSelect, onClose }: Props) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const skillById = new Map(data.skills.map((skill) => [skill.id, skill]));
    const collator = locale === "en" ? "en" : locale === "ja" ? "ja" : "zh-Hant";
    return meldableSkills(data.driftstones)
      .map((entry) => ({ entry, skill: skillById.get(entry.skillId) }))
      .filter(({ entry, skill }) =>
        meldableSkillMatches(entry, skill?.name ?? entry.skillId, skill?.aliases, query),
      )
      .sort((a, b) => {
        if ((a.entry.skillId === currentSkill) !== (b.entry.skillId === currentSkill)) {
          return a.entry.skillId === currentSkill ? -1 : 1;
        }
        const category =
          CATEGORY_ORDER.indexOf(a.skill?.category ?? "") - CATEGORY_ORDER.indexOf(b.skill?.category ?? "");
        if (category !== 0) return category;
        return (a.skill?.name ?? a.entry.skillId).localeCompare(b.skill?.name ?? b.entry.skillId, collator);
      });
  }, [currentSkill, data.driftstones, data.skills, locale, query]);

  return (
    <Modal
      title={t("driftPicker.title", { piece: piece.name, slot: slotIndex + 1 })}
      onClose={onClose}
      actions={
        currentSkill ? (
          <button className="btn btn-ghost btn-sm" onClick={() => onSelect(null)}>
            {t("driftPicker.clearSlot")}
          </button>
        ) : undefined
      }
    >
      <input
        className="search-input drift-picker-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("driftPicker.searchPlaceholder")}
        aria-label={t("driftPicker.searchPlaceholder")}
      />

      <div className="result-count" style={{ marginTop: 10 }}>
        {t("driftPicker.skillCount", { count: rows.length })}
      </div>

      <div className="drift-skill-list">
        {rows.map(({ entry, skill }) => (
          <button
            key={entry.skillId}
            className={`pick-item drift-skill-item ${currentSkill === entry.skillId ? "selected" : ""}`}
            onClick={() => onSelect(entry.skillId)}
          >
            <span style={{ minWidth: 0 }}>
              <span className="pick-name">
                {skill?.name ?? entry.skillId} Lv{entry.level}
                {currentSkill === entry.skillId && (
                  <span className="chip skill" style={{ marginLeft: 8 }}>
                    {t("driftPicker.current")}
                  </span>
                )}
              </span>
              <span className="pick-meta drift-skill-sources">
                {entry.sources.map((source) => (
                  <span key={source.stoneId}>
                    {source.stoneName}{" "}
                    <b>{source.probability === null ? t("drift.weightUnknown") : formatPercent(source.probability)}</b>
                  </span>
                ))}
              </span>
            </span>
          </button>
        ))}
        {rows.length === 0 && <p className="prose">{t("driftPicker.noResults")}</p>}
      </div>
    </Modal>
  );
}
