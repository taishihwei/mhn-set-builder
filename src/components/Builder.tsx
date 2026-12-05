import { useMemo, useState } from "react";
import ArmorPicker from "./ArmorPicker";
import DriftPicker from "./DriftPicker";
import StatsPanel from "./StatsPanel";
import SkillSearch from "./SkillSearch";
import { PARTS, armorGradeOf, computeStats, emptyBuild } from "../lib/game";
import { thumb } from "../lib/ui";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onChange: (build: Build) => void;
  onSave: (name: string) => void;
  onShare: () => void;
}

type Picker =
  | { type: "armor"; part: string }
  | { type: "drift"; part: string; slot: number }
  | null;

export default function Builder({ data, build, onChange, onSave, onShare }: Props) {
  const [picker, setPicker] = useState<Picker>(null);
  const stats = useMemo(() => computeStats(data, build), [data, build]);

  const skillName = (id: string) => data.skills.find((entry) => entry.id === id)?.name ?? id;

  const selectArmor = (part: string, id: string) => {
    const found = data.armor.find((entry) => entry.id === id);
    if (!found) return;
    onChange({
      ...build,
      armor: {
        ...build.armor,
        [part]: { id, grade: found.grades[found.grades.length - 1].g, level: 1, drifts: [] },
      },
    });
    setPicker(null);
  };

  const removeArmor = (part: string) => {
    onChange({ ...build, armor: { ...build.armor, [part]: null } });
    setPicker(null);
  };

  const setDrift = (part: string, slot: number, skillId: string | null) => {
    const current = build.armor[part];
    if (!current) return;
    const drifts = [...current.drifts];
    while (drifts.length <= slot) drifts.push("");
    drifts[slot] = skillId ?? "";
    onChange({ ...build, armor: { ...build.armor, [part]: { ...current, drifts } } });
    setPicker(null);
  };

  return (
    <div>
      <div className="page-intro">
        <h1>配裝模擬</h1>
        <p>在技能搜尋區設定技能與武器，再選擇任一部位防具進行手動微調。</p>
      </div>

      <SkillSearch data={data} build={build} onApply={onChange} onChange={onChange} />

      <div className="builder-layout">
        <div className="builder-main">
          <div className="armor-grid">
            {PARTS.map((part) => {
              const partName = data.armorParts.find((entry) => entry.id === part)?.name ?? part;
              const selection = build.armor[part];
              const piece = selection ? data.armor.find((entry) => entry.id === selection.id) ?? null : null;
              const grade = piece && selection ? armorGradeOf(piece, selection.grade) : null;
              const defense = grade && selection ? grade.def[Math.min(selection.level, 5) - 1] : 0;
              const slots = grade?.slots ?? 0;

              return (
                <section
                  key={part}
                  className={`card armor-card ${piece ? "" : "empty-slot"}`}
                  onClick={() => setPicker({ type: "armor", part })}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => event.key === "Enter" && setPicker({ type: "armor", part })}
                >
                  <div className="armor-card-head">
                    <span className="part-label">{partName}</span>
                    {piece && selection && (
                      <span className="card-controls" onClick={(event) => event.stopPropagation()}>
                        <select
                          aria-label={`${partName}級別`}
                          value={selection.grade}
                          onChange={(event) =>
                            onChange({
                              ...build,
                              armor: { ...build.armor, [part]: { ...selection, grade: Number(event.target.value) } },
                            })
                          }
                        >
                          {piece.grades.map((entry) => (
                            <option key={entry.g} value={entry.g}>
                              G{entry.g}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`${partName}強化等級`}
                          value={selection.level}
                          onChange={(event) =>
                            onChange({
                              ...build,
                              armor: { ...build.armor, [part]: { ...selection, level: Number(event.target.value) } },
                            })
                          }
                        >
                          {[1, 2, 3, 4, 5].map((level) => (
                            <option key={level} value={level}>
                              Lv{level}
                            </option>
                          ))}
                        </select>
                      </span>
                    )}
                  </div>

                  {piece && grade && selection ? (
                    <>
                      <div className="armor-card-body">
                        <div className="equip-thumb armor">
                          <img src={thumb(piece.image, 160)} alt={piece.name} />
                        </div>
                        <div>
                          <h3 className="equip-name">{piece.name}</h3>
                          <div className="equip-meta">{piece.seriesName}</div>
                          <div className="skill-mini" style={{ marginTop: 6 }}>
                            {grade.skills.length === 0 && <span className="chip muted">無技能</span>}
                            {grade.skills.map(([id, level]) => (
                              <span key={id} className="chip skill">
                                {skillName(id)} Lv{level}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="armor-card-foot">
                        <span>
                          防禦 <strong>{defense}</strong>
                        </span>
                        <span className="drift-slots">
                          {Array.from({ length: slots }).map((_, index) => {
                            const driftSkill = selection.drifts[index];
                            return (
                              <button
                                key={index}
                                type="button"
                                className={`drift-slot ${driftSkill ? "filled" : ""}`}
                                title={driftSkill ? skillName(driftSkill) : "漂移鑲嵌槽"}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setPicker({ type: "drift", part, slot: index });
                                }}
                              >
                                {driftSkill ? "◆" : "+"}
                              </button>
                            );
                          })}
                          {slots === 0 && <span className="chip muted">無鑲嵌槽</span>}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="equip-thumb armor empty">＋</div>
                      <div className="equip-meta">點擊選擇{partName}防具</div>
                    </>
                  )}
                </section>
              );
            })}
          </div>
        </div>

        <aside className="builder-side">
          <StatsPanel
            data={data}
            stats={stats}
            build={build}
            onName={(name) => onChange({ ...build, name })}
            onSave={onSave}
            onShare={onShare}
            onClear={() => onChange(emptyBuild())}
          />
        </aside>
      </div>

      {picker?.type === "armor" && (
        <ArmorPicker
          data={data}
          part={picker.part}
          currentId={build.armor[picker.part]?.id ?? null}
          onSelect={(id) => selectArmor(picker.part, id)}
          onRemove={() => removeArmor(picker.part)}
          onClose={() => setPicker(null)}
        />
      )}
      {picker?.type === "drift" &&
        (() => {
          const selection = build.armor[picker.part];
          const piece = selection ? data.armor.find((entry) => entry.id === selection.id) : null;
          if (!piece || !selection) return null;
          return (
            <DriftPicker
              data={data}
              piece={piece}
              slotIndex={picker.slot}
              currentSkill={selection.drifts[picker.slot] ?? null}
              onSelect={(skillId) => setDrift(picker.part, picker.slot, skillId)}
              onClose={() => setPicker(null)}
            />
          );
        })()}
    </div>
  );
}
