import { useEffect, useRef, useState } from "react";
import type { SkillTotal } from "../lib/game";
import { useI18n } from "../lib/i18n";

interface Props {
  total: SkillTotal;
  onClose: () => void;
}

/**
 * Bottom sheet showing a skill's per-level descriptions, with the build's
 * current level highlighted. Dismiss via backdrop, close button, Escape,
 * or dragging the handle down.
 */
export default function SkillDetailSheet({ total, onClose }: Props) {
  const { t } = useI18n();
  const [dragY, setDragY] = useState(0);
  const dragStart = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const { skill, level, driftLevel } = total;
  const current = Math.min(level, skill.max);
  const equipment = level - driftLevel;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const sourceParts = [
    equipment > 0 ? t("stats.skillEquipment", { level: equipment }) : null,
    driftLevel > 0 ? t("stats.skillDrift", { level: driftLevel }) : null,
  ].filter(Boolean);

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label={skill.name}
        onClick={(event) => event.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragStart.current === null ? "transform 0.2s ease" : "none",
        }}
      >
        <div
          className="sheet-handle-zone"
          onPointerDown={(event) => {
            dragStart.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (dragStart.current !== null) {
              setDragY(Math.max(0, event.clientY - dragStart.current));
            }
          }}
          onPointerUp={() => {
            if (dragY > 90) onClose();
            dragStart.current = null;
            setDragY(0);
          }}
          onPointerCancel={() => {
            dragStart.current = null;
            setDragY(0);
          }}
        >
          <span className="sheet-handle" aria-hidden="true" />
        </div>
        <div className="sheet-head">
          <h2>{skill.name}</h2>
          <span className="sheet-current-chip">
            {t("stats.skillCurrent", { level: current, max: skill.max })}
            {level > skill.max ? ` (+${level - skill.max})` : ""}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="sheet-close"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            ✕
          </button>
        </div>
        {sourceParts.length > 0 && <div className="sheet-source">{sourceParts.join(" ＋ ")}</div>}
        <div className="sheet-levels">
          {skill.levels.map((entry) => {
            const isCurrent = entry.lv === current;
            return (
              <div
                key={entry.lv}
                className={`sheet-level-row${isCurrent ? " current" : entry.lv < current ? " reached" : ""}`}
              >
                <span className="sheet-level-lv">Lv{entry.lv}</span>
                <span className="sheet-level-desc">{entry.desc}</span>
                {isCurrent && <span className="sheet-current-tag">{t("stats.skillCurrentTag")}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
