import type { GameData } from "../types";
import { useI18n } from "../lib/i18n";

interface Props {
  data: GameData;
  counts: Record<string, number>;
}

export default function AboutView({ data, counts }: Props) {
  const { locale, t } = useI18n();
  const [year, month, day] = data.meta.generatedAt.split("-");
  const updated = data.meta.generatedAt
    ? t("about.date", { year, month: Number(month), day: Number(day) })
    : "—";
  const sourceUrl =
    locale === "en"
      ? "https://monsterhunternow.com"
      : locale === "ja"
        ? "https://monsterhunternow.com/ja"
        : "https://monsterhunternow.com/zh";
  const sourceLabel =
    locale === "en"
      ? "monsterhunternow.com"
      : locale === "ja"
        ? "monsterhunternow.com/ja"
        : "monsterhunternow.com/zh";
  const stats = [
    { labelKey: "about.weaponLabel", countKey: "about.weaponCount", count: counts.weapons ?? 0 },
    { labelKey: "about.armorLabel", countKey: "about.armorCount", count: counts.armor ?? 0 },
    { labelKey: "about.skillLabel", countKey: "about.skillCount", count: counts.skills ?? 0 },
    { labelKey: "about.monsterLabel", countKey: "about.monsterCount", count: counts.monsters ?? 0 },
    { labelKey: "about.driftstoneLabel", countKey: "about.driftstoneCount", count: counts.driftstones ?? 0 },
  ] as const;
  return (
    <div>
      <div className="page-intro">
        <h1>{t("about.title")}</h1>
        <p>{t("about.intro")}</p>
      </div>

      <div className="about-grid">
        <section className="card panel">
          <div className="panel-head">
            <h3>{t("about.overview")}</h3>
          </div>
          <div className="panel-body">
            <ul className="fact-list">
              <li>
                <span>{t("about.source")}</span>
                <b>
                  <a href={sourceUrl} target="_blank" rel="noreferrer">
                    {sourceLabel}
                  </a>
                </b>
              </li>
              <li>
                <span>{t("about.updated")}</span>
                <b>{updated}</b>
              </li>
            </ul>
            <div className="about-stats">
              {stats.map((stat) => {
                const countText = t(stat.countKey, { count: stat.count });
                const unit = countText.replace(String(stat.count), "").trim();
                return (
                  <div className="about-stat" key={stat.labelKey}>
                    <b>
                      {stat.count}
                      {unit ? <small>{unit}</small> : null}
                    </b>
                    <span>{t(stat.labelKey)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h3>{t("about.howCalculated")}</h3>
          </div>
          <div className="panel-body prose" style={{ margin: 0 }}>
            <p style={{ marginTop: 0 }}>
              {t("about.calc1")}
            </p>
            <p>
              {t("about.calc2")}
            </p>
            <p style={{ marginBottom: 0 }}>
              {t("about.calc3")}
            </p>
          </div>
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h3>{t("about.updateFlow")}</h3>
          </div>
          <div className="panel-body prose" style={{ margin: 0 }}>
            <p style={{ marginTop: 0 }}>
              {t("about.update1")}
            </p>
            <p style={{ marginBottom: 0 }}>
              {t("about.update2")}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
