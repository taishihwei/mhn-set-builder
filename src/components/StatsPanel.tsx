import { useEffect, useState } from "react";
import { sortSkillTotals, type BuildStats } from "../lib/game";
import { useI18n } from "../lib/i18n";
import type { Build } from "../types";
import SkillDetailSheet from "./SkillDetailSheet";

interface Props {
  stats: BuildStats;
  build: Build;
  onName: (name: string) => void;
  onSave: (name: string) => void;
  onClear: () => void;
}

export default function StatsPanel({ stats, build, onName, onSave, onClear }: Props) {
  const { t } = useI18n();
  const [name, setName] = useState(build.name);
  const [detailSkillId, setDetailSkillId] = useState<string | null>(null);
  const detailTotal = stats.skills.find((total) => total.skill.id === detailSkillId) ?? null;

  // Loading a saved or shared build replaces the whole build object.
  useEffect(() => setName(build.name), [build.name]);

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h3>{t("stats.skillsTitle")}</h3>
          <span className="chip muted">{t("stats.skillsCount", { count: stats.skills.length })}</span>
        </div>
        {stats.skills.length === 0 ? (
          <div className="empty-hint">
            {t("stats.noSkills")}
            <br />
            {t("stats.noSkillsHint")}
          </div>
        ) : (
          <div className="manual-skills">
            {sortSkillTotals(stats.skills).map((total) => {
              const max = total.skill.max;
              const equipment = Math.min(total.level - total.driftLevel, max);
              const drift = Math.min(total.driftLevel, max - equipment);
              return (
                <button
                  type="button"
                  className="manual-skill-button"
                  key={total.skill.id}
                  onClick={() => setDetailSkillId(total.skill.id)}
                  aria-label={t("stats.skillDetailAria", { name: total.skill.name })}
                  title={total.skill.name}
                >
                  <span className="manual-skill-name">{total.skill.name}</span>
                  <span className="manual-skill-meta">
                    <span className="skill-segments" aria-hidden="true">
                      {Array.from({ length: max }, (_, index) => (
                        <i
                          key={index}
                          className={index < equipment ? "eq" : index < equipment + drift ? "dr" : ""}
                        />
                      ))}
                    </span>
                    <span className="result-skill-level">
                      {Math.min(total.level, max)}/{max}
                      {total.level > max ? ` (+${total.level - max})` : ""}
                    </span>
                    <span className="manual-skill-chevron" aria-hidden="true">
                      ›
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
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
          <button className="btn btn-primary" onClick={() => onSave(name)}>
            {t("stats.save")}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onClear}>
            {t("stats.clearBuild")}
          </button>
        </div>
      </section>

      {detailTotal && <SkillDetailSheet total={detailTotal} onClose={() => setDetailSkillId(null)} />}
    </>
  );
}
