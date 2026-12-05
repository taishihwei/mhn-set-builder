import { useMemo, useState } from "react";
import ArmorPicker from "./ArmorPicker";
import DriftPicker from "./DriftPicker";
import WeaponPicker from "./WeaponPicker";
import StatsPanel from "./StatsPanel";
import SkillSearch from "./SkillSearch";
import { PARTS, armorGradeOf, computeStats, emptyBuild, weaponGradeOf } from "../lib/game";
import { elementStyle, thumb } from "../lib/ui";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  build: Build;
  onChange: (build: Build) => void;
  onSave: (name: string) => void;
  onShare: () => void;
  onGoMonsters: () => void;
}

type Picker =
  | { type: "weapon" }
  | { type: "armor"; part: string }
  | { type: "drift"; part: string; slot: number }
  | null;

export default function Builder({ data, build, onChange, onSave, onShare, onGoMonsters }: Props) {
  const [picker, setPicker] = useState<Picker>(null);
  const stats = useMemo(() => computeStats(data, build), [data, build]);

  const weapon = build.weapon ? data.weapons.find((entry) => entry.id === build.weapon!.id) ?? null : null;
  const weaponGrade = weapon && build.weapon ? weaponGradeOf(weapon, build.weapon.grade) : null;
  const weaponLevel = weaponGrade && build.weapon ? weaponGrade.levels[Math.min(build.weapon.level, 5) - 1] : null;
  const weaponType = data.weaponTypes.find((entry) => entry.id === weapon?.type);
  const target = build.target ? data.monsters.find((monster) => monster.id === build.target) ?? null : null;

  const skillName = (id: string) => data.skills.find((entry) => entry.id === id)?.name ?? id;

  const selectWeapon = (id: string) => {
    const found = data.weapons.find((entry) => entry.id === id);
    if (!found) return;
    onChange({
      ...build,
      weapon: { id, grade: found.grades[found.grades.length - 1].g, level: 1 },
    });
    setPicker(null);
  };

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

  const elementOf = (code: keyof typeof data.elements) => data.elements[code];
  const weaponElement = weapon ? elementOf(weapon.element) : null;

  const compatibility = (() => {
    if (!target) return null;
    if (!weapon) return { hit: false, text: "尚未選擇武器" };
    if (weapon.element === "NO_ELEMENT") return { hit: false, text: "無屬性武器，不受弱點屬性影響" };
    if (target.weakness.includes(weapon.element)) return { hit: true, text: `屬性相性良好：${weaponElement?.name}命中弱點` };
    return { hit: false, text: `此魔物不怕${weaponElement?.name}，可考慮更換武器` };
  })();

  return (
    <div>
      <div className="page-intro">
        <h1>配裝模擬</h1>
        <p>選擇技能搜尋最佳組合，或點選武器與任一部位防具進行手動微調。</p>
      </div>

      <SkillSearch data={data} build={build} onApply={onChange} />

      <div className="target-strip panel" style={{ marginBottom: 18 }}>
        <label htmlFor="target">狩獵目標</label>
        <select
          id="target"
          value={build.target ?? ""}
          onChange={(event) => onChange({ ...build, target: event.target.value || null })}
        >
          <option value="">未指定魔物</option>
          {data.monsters.map((monster) => (
            <option key={monster.id} value={monster.id}>
              {monster.name}
            </option>
          ))}
        </select>
        {target && (
          <>
            {target.weakness.map((code) => (
              <span key={code} className="chip weakness" style={elementStyle(elementOf(code).color)}>
                弱點 {elementOf(code).short}
              </span>
            ))}
            {compatibility && <span className={`compat ${compatibility.hit ? "hit" : "miss"}`}>{compatibility.text}</span>}
          </>
        )}
        {!target && (
          <button className="btn btn-ghost btn-sm" onClick={onGoMonsters}>
            從魔物圖鑑挑選
          </button>
        )}
      </div>

      <div className="builder-layout">
        <div className="builder-main">
          <section
            className="card weapon-card"
            onClick={() => setPicker({ type: "weapon" })}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => event.key === "Enter" && setPicker({ type: "weapon" })}
          >
            {weapon && weaponGrade ? (
              <>
                <div className="equip-thumb">
                  <img src={thumb(weapon.image, 300)} alt={weapon.name} />
                </div>
                <div>
                  <span className="chip">{weaponType?.name ?? weapon.type}</span>{" "}
                  {weaponElement && (
                    <span className="chip element" style={elementStyle(weaponElement.color)}>
                      {weaponElement.name}
                    </span>
                  )}
                  <h2 className="equip-name">{weaponGrade.name}</h2>
                  <div className="equip-meta">
                    {weapon.seriesName}・G{weaponGrade.g}
                  </div>
                  <div className="equip-stats">
                    <div className="mini-stat">
                      <span>攻擊力</span>
                      <strong>{weaponLevel?.[0] ?? 0}</strong>
                    </div>
                    <div className="mini-stat" style={elementStyle(weaponElement?.color ?? "#a8adb7")}>
                      <span>屬性值</span>
                      <strong className="element-value">{weaponLevel?.[1] ?? 0}</strong>
                    </div>
                    <div className="mini-stat">
                      <span>會心率</span>
                      <strong>{weaponLevel?.[2] ?? 0}%</strong>
                    </div>
                    {weaponGrade.sp && (
                      <div className="mini-stat">
                        <span>SP 技能</span>
                        <strong style={{ fontSize: 15 }}>{weaponType?.sp || "特殊技能"} Lv{weaponGrade.sp[1]}</strong>
                      </div>
                    )}
                  </div>
                  <div className="weapon-skills">
                    {weaponGrade.skills.length === 0 && <span className="chip muted">此級別無裝備技能</span>}
                    {weaponGrade.skills.map(([id, level]) => (
                      <span key={id} className="chip skill">
                        {skillName(id)} Lv{level}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="level-controls" onClick={(event) => event.stopPropagation()}>
                  <div>
                    <label htmlFor="weapon-grade">級別</label>
                    <select
                      id="weapon-grade"
                      value={build.weapon?.grade}
                      onChange={(event) =>
                        build.weapon &&
                        onChange({ ...build, weapon: { ...build.weapon, grade: Number(event.target.value) } })
                      }
                    >
                      {weapon.grades.map((grade) => (
                        <option key={grade.g} value={grade.g}>
                          G{grade.g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="weapon-level">強化等級</label>
                    <select
                      id="weapon-level"
                      value={build.weapon?.level}
                      onChange={(event) =>
                        build.weapon &&
                        onChange({ ...build, weapon: { ...build.weapon, level: Number(event.target.value) } })
                      }
                    >
                      {[1, 2, 3, 4, 5].map((level) => (
                        <option key={level} value={level}>
                          Lv{level}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => onChange({ ...build, weapon: null })}
                    type="button"
                  >
                    卸下武器
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="equip-thumb empty">未選擇</div>
                <div>
                  <h2 className="equip-name">選擇武器</h2>
                  <div className="equip-meta">從 14 種武器類型中挑選，設定級別與強化等級</div>
                </div>
              </>
            )}
          </section>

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

      {picker?.type === "weapon" && (
        <WeaponPicker
          data={data}
          currentId={build.weapon?.id ?? null}
          onSelect={selectWeapon}
          onClose={() => setPicker(null)}
        />
      )}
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
