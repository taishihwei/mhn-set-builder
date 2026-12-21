import { useEffect, useState } from "react";
import { currentSkillLevel, skillLevelText, type BuildStats } from "../lib/game";
import { elementStyle } from "../lib/ui";
import { styleName } from "../lib/styles";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  stats: BuildStats;
  build: Build;
  onName: (name: string) => void;
  onSave: (name: string) => void;
  onShare: () => void;
  onClear: () => void;
}

export default function StatsPanel({ data, stats, build, onName, onSave, onShare, onClear }: Props) {
  const [name, setName] = useState(build.name);
  const element = data.elements[stats.element];

  // Loading a saved or shared build replaces the whole build object.
  useEffect(() => setName(build.name), [build.name]);

  const save = () => {
    onSave(name);
  };

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h3>能力值總覽</h3>
          {stats.weapon && <span className="chip muted">{data.weaponTypes.find((t) => t.id === stats.weapon?.type)?.name}</span>}
        </div>

        <div className="stat-hero">
          <div className="stat-cell">
            <span>防禦力</span>
            <strong>{stats.defense}</strong>
          </div>
          <div className="stat-cell">
            <span>攻擊力</span>
            <strong>{stats.attack}</strong>
          </div>
          <div className="stat-cell" style={elementStyle(element?.color ?? "#a8adb7")}>
            <span>屬性攻擊</span>
            <strong className="element-color">{stats.elementAttack}</strong>
            <small>{stats.elementAttack > 0 ? element?.short : "無"}</small>
          </div>
          <div className="stat-cell">
            <span>會心率</span>
            <strong>{stats.critical}</strong>
            <small>%</small>
          </div>
        </div>

        <div className="panel-body" style={{ display: "grid", gap: 8, fontSize: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
            <span>SP 技能</span>
            <span style={{ color: "var(--text)" }}>
              {stats.sp ? `【SP】${stats.sp.name} Lv${stats.sp.level}` : "—"}
            </span>
          </div>
          {stats.weapon && styleName(stats.weapon.type, build.weapon?.style) && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
              <span>風格</span>
              <span style={{ color: "var(--text)" }}>{styleName(stats.weapon.type, build.weapon?.style)}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
            <span>裝備件數</span>
            <span style={{ color: "var(--text)" }}>
              {stats.armor.filter(Boolean).length} / 5 部位
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
            <span>漂移鑲嵌</span>
            <span style={{ color: "var(--text)" }}>
              {stats.armor.reduce((sum, entry) => sum + (entry?.selection.drifts.filter(Boolean).length ?? 0), 0)} 個技能
            </span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>技能合計</h3>
          <span className="chip muted">{stats.skills.length} 項</span>
        </div>
        <div style={{ maxHeight: "46vh", overflow: "auto" }}>
          {stats.skills.length === 0 && <div className="empty-hint">尚未配置任何技能。<br />先選好武器與防具吧。</div>}
          {stats.skills.map((total) => {
            const level = currentSkillLevel(total);
            const shown = Math.min(total.level, total.skill.max);
            return (
              <div key={total.skill.id} className="skill-total">
                <div className="skill-total-head">
                  <b>{total.skill.name}</b>
                  <em className={total.level >= total.skill.max ? "maxed" : ""}>
                    Lv {skillLevelText(total)}
                    {total.level > total.skill.max ? `（+${total.level - total.skill.max}）` : ""}
                  </em>
                </div>
                <div className="skill-bar">
                  {Array.from({ length: total.skill.max }).map((_, index) => (
                    <i key={index} className={index < shown ? "on" : ""} />
                  ))}
                </div>
                <div className="skill-desc">{level?.desc}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>儲存與分享</h3>
        </div>
        <div className="panel-body" style={{ display: "grid", gap: 8 }}>
          <input
            className="search-input"
            type="text"
            inputMode="text"
            enterKeyHint="done"
            placeholder="配裝名稱，例如：火屬性泛用"
            value={name}
            maxLength={24}
            onChange={(event) => {
              setName(event.target.value);
              onName(event.target.value);
            }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={save}>
              儲存配裝
            </button>
            <button className="btn" style={{ flex: 1 }} onClick={onShare}>
              分享配裝
            </button>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClear}>
            清空目前配裝
          </button>
        </div>
      </section>
    </>
  );
}
