import { useEffect, useMemo, useState } from "react";
import { useI18n, type Locale } from "../lib/i18n";
import { WEAPON_STYLES, styleName } from "../lib/styles";
import type { GameData } from "../types";

interface GuideAction {
  name: string;
  desc: string;
}

interface GuideSection {
  intro: string;
  actions: GuideAction[];
  tips: string[];
  videoId?: string;
  videoIds?: string[];
}

type GuideLocale = Record<"base" | "style1" | "style2", GuideSection>;
type WeaponGuideData = Record<string, Record<Locale, GuideLocale>>;

type StyleTab = "base" | "style1" | "style2";

let cache: WeaponGuideData | null = null;

async function loadWeaponGuide(): Promise<WeaponGuideData> {
  if (cache) return cache;
  const response = await fetch(`${import.meta.env.BASE_URL}data/weapon-guide.json`);
  if (!response.ok) throw new Error(String(response.status));
  cache = (await response.json()) as WeaponGuideData;
  return cache;
}

function VideoEmbed({ videoId, title }: { videoId: string; title: string }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [videoId]);
  if (playing) {
    return (
      <div className="weapon-video">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      className="weapon-video weapon-video-facade"
      onClick={() => setPlaying(true)}
      aria-label={`${t("weapons.play")}：${title}`}
    >
      <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" />
      <span className="weapon-video-play" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

interface Props {
  data: GameData;
}

export default function WeaponGuide({ data }: Props) {
  const { locale, t } = useI18n();
  const [guide, setGuide] = useState<WeaponGuideData | null>(cache);
  const [failed, setFailed] = useState(false);
  const [weaponType, setWeaponType] = useState(data.weaponTypes[0]?.id ?? "");
  const [tab, setTab] = useState<StyleTab>("base");

  useEffect(() => {
    let cancelled = false;
    loadWeaponGuide()
      .then((loaded) => {
        if (!cancelled) setGuide(loaded);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const typeName = useMemo(
    () => data.weaponTypes.find((entry) => entry.id === weaponType)?.name ?? weaponType,
    [data.weaponTypes, weaponType],
  );
  const styles = WEAPON_STYLES[weaponType] ?? [];
  const section = guide?.[weaponType]?.[locale]?.[tab];
  const videos = section ? (section.videoIds ?? (section.videoId ? [section.videoId] : [])) : [];
  const tabTitle =
    tab === "base"
      ? t("weapons.base")
      : `${t(tab === "style1" ? "weapons.style1" : "weapons.style2")}・${
          styles[tab === "style1" ? 0 : 1]
            ? styleName(weaponType, styles[tab === "style1" ? 0 : 1].id, locale)
            : ""
        }`;

  return (
    <div>
      <div className="page-intro">
        <h1>{t("weapons.title")}</h1>
        <p>{t("weapons.intro")}</p>
      </div>

      <div className="weapon-type-row" role="tablist" aria-label={t("weapons.title")}>
        {data.weaponTypes.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={entry.id === weaponType}
            className={`weapon-type-chip${entry.id === weaponType ? " active" : ""}`}
            onClick={() => setWeaponType(entry.id)}
          >
            {entry.name}
          </button>
        ))}
      </div>

      <div className="weapon-style-tabs" role="tablist" aria-label={typeName}>
        {(["base", "style1", "style2"] as StyleTab[]).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={`weapon-style-tab${tab === value ? " active" : ""}`}
            onClick={() => setTab(value)}
          >
            {value === "base"
              ? t("weapons.base")
              : `${t(value === "style1" ? "weapons.style1" : "weapons.style2")} ${styleName(
                  weaponType,
                  styles[value === "style1" ? 0 : 1]?.id,
                  locale,
                ) ?? ""}`}
          </button>
        ))}
      </div>

      {failed && <p className="weapon-guide-status">{t("weapons.loadFailed")}</p>}
      {!guide && !failed && <p className="weapon-guide-status">{t("weapons.loading")}</p>}

      {section && (
        <section className="weapon-guide-body">
          <h2>
            {typeName}・{tabTitle}
          </h2>
          {videos.map((videoId) => (
            <VideoEmbed key={videoId} videoId={videoId} title={`${typeName} ${tabTitle}`} />
          ))}
          {section.intro &&
            section.intro.split("\n").map((line, index) => <p key={index}>{line}</p>)}
          {section.actions.length > 0 && (
            <>
              <h3>{t("weapons.actions")}</h3>
              <dl className="weapon-actions">
                {section.actions.map((action, index) => (
                  <div key={index} className="weapon-action">
                    <dt>{action.name}</dt>
                    <dd>
                      {action.desc.split("\n").map((line, lineIndex) => (
                        <span key={lineIndex}>
                          {line}
                          {lineIndex < action.desc.split("\n").length - 1 && <br />}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {section.tips.length > 0 && (
            <>
              <h3>{t("weapons.tips")}</h3>
              <ul className="weapon-tips">
                {section.tips.map((tip, index) => (
                  <li key={index}>{tip}</li>
                ))}
              </ul>
            </>
          )}
          <p className="weapon-guide-source">{t("weapons.source")}</p>
        </section>
      )}
    </div>
  );
}
