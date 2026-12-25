import { useMemo, useRef, useState } from "react";
import Modal from "./Modal";
import { armorGradeOf, indexData, weaponGradeOf } from "../lib/game";
import { recognizeBuildCard, type OcrProgress } from "../lib/ocr";
import { parseOcrBuild, type OcrSlotResult } from "../lib/ocrParse";
import { canSelectStyle, styleDisplayName, stylesForType } from "../lib/styles";
import { useI18n } from "../lib/i18n";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onApply: (build: Build) => void;
  onClose: () => void;
  notify: (message: string) => void;
}

interface RowState {
  chosenId: string;
  grade: number;
  drifts: string[];
}

export default function ImageImportModal({ data, build, onApply, onClose, notify }: Props) {
  const { locale, t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [slots, setSlots] = useState<OcrSlotResult[] | null>(null);
  const [rows, setRows] = useState<RowState[]>([]);
  const [styleId, setStyleId] = useState<string>("");

  const indexes = useMemo(() => indexData(data), [data]);
  const meldableSkills = useMemo(() => {
    const ids = new Set(data.driftstones.flatMap((stone) => stone.skills.map(([id]) => id)));
    return data.skills
      .filter((skill) => ids.has(skill.id))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
  }, [data]);

  const partName = (slot: string) =>
    slot === "weapon"
      ? t("common.weapon")
      : data.armorParts.find((entry) => entry.id === slot)?.name ?? slot;
  const pieceName = (slot: string, id: string) =>
    slot === "weapon"
      ? indexes.weapons.get(id)?.name ?? id
      : indexes.armor.get(id)?.name ?? id;
  const gradesOf = (slot: string, id: string): number[] => {
    if (!id) return [];
    const piece = slot === "weapon" ? indexes.weapons.get(id) : indexes.armor.get(id);
    return piece?.grades.map((grade) => grade.g) ?? [];
  };
  const driftSlotsOf = (slot: string, id: string, grade: number): number => {
    if (slot === "weapon" || !id) return 0;
    const piece = indexes.armor.get(id);
    return piece ? armorGradeOf(piece, grade).slots : 0;
  };

  const handleFile = async (file: File) => {
    setProgress({ phase: "downloading", percent: 0 });
    try {
      const text = await recognizeBuildCard(file, setProgress);
      const result = parseOcrBuild(text, data);
      setSlots(result.slots);
      setStyleId(result.styleId ?? "");
      setRows(
        result.slots.map((slot) => {
          const grades = gradesOf(slot.slot, slot.chosenId ?? "");
          const grade = grades.includes(slot.grade)
            ? slot.grade
            : grades.filter((g) => g <= slot.grade).slice(-1)[0] ?? grades[grades.length - 1] ?? slot.grade;
          const driftCount = driftSlotsOf(slot.slot, slot.chosenId ?? "", grade);
          return {
            chosenId: slot.chosenId ?? "",
            grade,
            drifts: Array.from({ length: driftCount }, (_, i) => slot.driftSkillIds[i] ?? ""),
          };
        }),
      );
    } catch {
      notify(t("import.failed"));
    } finally {
      setProgress(null);
    }
  };

  const updateRow = (index: number, patch: Partial<RowState>) => {
    setRows((current) =>
      current.map((row, i) => {
        if (i !== index || !slots) return row;
        const next = { ...row, ...patch };
        const slot = slots[index].slot;
        if (patch.chosenId !== undefined || patch.grade !== undefined) {
          const grades = gradesOf(slot, next.chosenId);
          if (grades.length && !grades.includes(next.grade)) {
            next.grade = grades.filter((g) => g <= next.grade).slice(-1)[0] ?? grades[grades.length - 1];
          }
          const driftCount = driftSlotsOf(slot, next.chosenId, next.grade);
          next.drifts = Array.from({ length: driftCount }, (_, j) => next.drifts[j] ?? "");
        }
        return next;
      }),
    );
  };

  const apply = () => {
    if (!slots) return;
    const next: Build = { ...build, weapon: null, armor: { ...build.armor } };
    slots.forEach((slot, index) => {
      const row = rows[index];
      if (slot.slot === "weapon") {
        const weapon = row.chosenId ? indexes.weapons.get(row.chosenId) : undefined;
        next.weapon = weapon
          ? {
              id: weapon.id,
              grade: row.grade,
              level: weaponGradeOf(weapon, row.grade).levels.length,
              style: canSelectStyle(weapon, row.grade) && styleId ? styleId : null,
            }
          : null;
      } else {
        const piece = row.chosenId ? indexes.armor.get(row.chosenId) : undefined;
        next.armor[slot.slot] = piece
          ? {
              id: piece.id,
              grade: row.grade,
              level: armorGradeOf(piece, row.grade).def.length,
              drifts: row.drifts,
            }
          : null;
      }
    });
    onApply(next);
    notify(t("import.done"));
    onClose();
  };

  const weaponRow = rows[0];
  const weaponPiece = weaponRow?.chosenId ? indexes.weapons.get(weaponRow.chosenId) : undefined;
  const showStyle = weaponPiece && canSelectStyle(weaponPiece, weaponRow.grade);

  const warningText = (slot: OcrSlotResult) =>
    slot.warnings
      .map((warning) => {
        if (warning === "notFound") return t("import.notRecognized");
        if (warning === "ambiguous") return t("import.ambiguous");
        if (warning === "gradeGuessed") return t("import.gradeGuessed");
        if (warning === "driftUnknown") return t("import.driftUnknown");
        return warning;
      })
      .join("；");

  return (
    <Modal title={t("import.title")} onClose={onClose}>
      {!slots ? (
        <div className="import-pick">
          <p className="import-hint">{t("import.hint")}</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void handleFile(file);
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={progress !== null}
            onClick={() => fileRef.current?.click()}
          >
            {progress
              ? t(progress.phase === "downloading" ? "import.downloading" : "import.recognizing", {
                  percent: progress.percent,
                })
              : t("import.choose")}
          </button>
          {progress && (
            <div className="import-progress" role="progressbar" aria-valuenow={progress.percent}>
              <div style={{ width: `${progress.percent}%` }} />
            </div>
          )}
        </div>
      ) : (
        <div className="import-confirm">
          <p className="import-hint">{t("import.confirmHint")}</p>
          {slots.map((slot, index) => {
            const row = rows[index];
            const unrecognized = !row.chosenId;
            return (
              <div className={`import-row${unrecognized ? " unrecognized" : ""}`} key={slot.slot}>
                <div className="import-row-head">
                  <span className="manual-part-label">{partName(slot.slot)}</span>
                  {slot.matchedText && <span className="import-matched">{slot.matchedText}</span>}
                </div>
                <div className="import-row-controls">
                  <select
                    value={row.chosenId}
                    aria-label={partName(slot.slot)}
                    onChange={(event) => updateRow(index, { chosenId: event.target.value })}
                  >
                    <option value="">{t("import.clearSlot")}</option>
                    {slot.candidates.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {pieceName(slot.slot, candidate.id)}
                      </option>
                    ))}
                  </select>
                  {row.chosenId && (
                    <select
                      value={row.grade}
                      aria-label="Grade"
                      onChange={(event) => updateRow(index, { grade: Number(event.target.value) })}
                    >
                      {gradesOf(slot.slot, row.chosenId).map((grade) => (
                        <option key={grade} value={grade}>
                          G{grade}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {row.drifts.map((drift, driftIndex) => (
                  <select
                    key={driftIndex}
                    className="import-drift"
                    value={drift}
                    aria-label={t("manual.driftstone")}
                    onChange={(event) => {
                      const drifts = [...row.drifts];
                      drifts[driftIndex] = event.target.value;
                      updateRow(index, { drifts });
                    }}
                  >
                    <option value="">{t("manual.emptySlot")}</option>
                    {meldableSkills.map((skill) => (
                      <option key={skill.id} value={skill.id}>
                        {skill.name}
                      </option>
                    ))}
                  </select>
                ))}
                {slot.slot === "weapon" && showStyle && (
                  <label className="import-style">
                    {t("import.style")}
                    <select value={styleId} onChange={(event) => setStyleId(event.target.value)}>
                      <option value="">{t("import.noStyle")}</option>
                      {stylesForType(weaponPiece.type).map((style) => (
                        <option key={style.id} value={style.id}>
                          {styleDisplayName(style, locale)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {slot.warnings.length > 0 && (
                  <p className="import-warning">{warningText(slot)}</p>
                )}
              </div>
            );
          })}
          <button type="button" className="btn btn-primary import-apply" onClick={apply}>
            {t("import.apply")}
          </button>
        </div>
      )}
    </Modal>
  );
}
