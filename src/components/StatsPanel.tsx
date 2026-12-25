import { useEffect, useState } from "react";
import { currentSkillLevel, skillLevelText, sortSkillTotals, type BuildStats } from "../lib/game";
import { elementStyle } from "../lib/ui";
import { styleName } from "../lib/styles";
import { useI18n } from "../lib/i18n";
import type { Build, GameData } from "../types";

interface Props {
  data: GameData;
  stats: BuildStats;
  build: Build;
  onName: (name: string) => void;
  onSave: (name: string) => void;
  onClear: () => void;
}

export default function StatsPanel({ data, stats, build, onName, onSave, onClear }: Props) {
  const { locale, t } = useI18n();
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
          <h3>{t("stats.title")}</h3>
          {stats.weapon && <span className="chip muted">{data.weaponTypes.find((t) => t.id === stats.weapon?.type)?.name}</span>}
        </div>

        <div className="stat-hero">
          <div className="stat-cell">
            <span>{t("stats.defense")}</span>
            <strong>{stats.defense}</strong>
          </div>
          <div className="stat-cell">
            <span>{t("stats.attack")}</span>
            <strong>{stats.attack}</strong>
          </div>
          <div className="stat-cell" style={elementStyle(element?.color ?? "#a8adb7")}>
            <span>{t("stats.elementAttack")}</span>
            <strong className="element-color">{stats.elementAttack}</strong>
            <small>{stats.elementAttack > 0 ? element?.short : t("common.none")}</small>
          </div>
          <div className="stat-cell">
            <span>{t("stats.affinity")}</span>
            <strong>{stats.critical}</strong>
            <small>%</small>
          </div>
        </div>

        <div className="panel-body" style={{ display: "grid", gap: 8, fontSize: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
            <span>{t("stats.spSkill")}</span>
            <span style={{ color: "var(--text)" }}>
              {stats.sp ? `【SP】${stats.sp.name} Lv${stats.sp.level}` : "—"}
            </span>
          </div>
          {stats.weapon && styleName(stats.weapon.type, build.weapon?.style, locale) && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
              <span>{t("stats.style")}</span>
              <span style={{ color: "var(--text)" }}>{styleName(stats.weapon.type, build.weapon?.style, locale)}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
            <span>{t("stats.armorPieces")}</span>
            <span style={{ color: "var(--text)" }}>
              {t("stats.armorPiecesValue", { count: stats.armor.filter(Boolean).length })}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
            <span>{t("stats.driftMelding")}</span>
            <span style={{ color: "var(--text)" }}>
              {t("stats.driftMeldingValue", { count: stats.armor.reduce((sum, entry) => sum + (entry?.selection.drifts.filter(Boolean).length ?? 0), 0) })}
            </span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>{t("stats.skillsTitle")}</h3>
          <span className="chip muted">{t("stats.skillsCount", { count: stats.skills.length })}</span>
        </div>
        <div style={{ maxHeight: "46vh", overflow: "auto" }}>
          {stats.skills.length === 0 && <div className="empty-hint">{t("stats.noSkills")}<br />{t("stats.noSkillsHint")}</div>}
          {sortSkillTotals(stats.skills).map((total) => {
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
          <h3>{t("stats.saveTitle")}</h3>
        </div>
        <div className="panel-body" style={{ display: "grid", gap: 8 }}>
          <input
            className="search-input"
            type="text"
            inputMode="text"
            enterKeyHint="done"
            placeholder={t("stats.namePlaceholder")}
            value={name}
            maxLength={24}
            onChange={(event) => {
              setName(event.target.value);
              onName(event.target.value);
            }}
          />
          <button className="btn btn-primary" onClick={save}>
            {t("stats.save")}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onClear}>
            {t("stats.clearBuild")}
          </button>
        </div>
      </section>
    </>
  );
}
