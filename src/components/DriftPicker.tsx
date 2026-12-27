import { useMemo, useState } from "react";
import Modal from "./Modal";
import { thumb, weightPercent } from "../lib/ui";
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

export default function DriftPicker({ data, piece, slotIndex, currentSkill, onSelect, onClose }: Props) {
  const { t } = useI18n();
  const initialStone = useMemo(() => {
    const owner = data.driftstones.find((stone) => stone.skills.some(([id]) => id === currentSkill));
    return owner?.id ?? data.driftstones[0]?.id ?? "";
  }, [currentSkill, data.driftstones]);
  const [stoneId, setStoneId] = useState(initialStone);

  const stone = data.driftstones.find((entry) => entry.id === stoneId);
  const totalWeight = stone?.skills.reduce((sum, [, , weight]) => sum + weight, 0) ?? 0;

  const skillInfo = (id: string) => data.skills.find((entry) => entry.id === id);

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
      <p className="prose" style={{ marginTop: 0 }}>
        {t("driftPicker.intro")}
      </p>

      <div className="stone-grid">
        {data.driftstones.map((entry) => (
          <button
            key={entry.id}
            className={`stone-chip ${entry.id === stoneId ? "active" : ""}`}
            onClick={() => setStoneId(entry.id)}
          >
            {entry.image && <img src={thumb(entry.image, 60)} alt="" loading="lazy" />}
            <span>{entry.name}</span>
          </button>
        ))}
      </div>

      <div className="result-count">
        {stone?.weightUnknown ? t("drift.weightUnknownNote") : t("driftPicker.meldableCount", { count: stone?.skills.length ?? 0 })}
      </div>

      <div className="pick-grid">
        {stone?.skills.map(([id, level, weight]) => {
          const info = skillInfo(id);
          return (
            <button
              key={`${id}-${level}`}
              className={`pick-item ${currentSkill === id ? "selected" : ""}`}
              onClick={() => onSelect(id)}
            >
              <span style={{ minWidth: 0 }}>
                <span className="pick-name">{info?.name ?? id}</span>
                <span className="pick-meta">
                  <span className="chip skill">Lv{level}</span>
                  <span className="chip muted">{stone?.weightUnknown ? t("drift.weightUnknown") : t("driftPicker.chance", { percent: weightPercent(weight, totalWeight) })}</span>
                </span>
                <span className="pick-meta" style={{ color: "var(--muted)", lineHeight: 1.5 }}>
                  {info?.levels.find((entry) => entry.lv === level)?.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
