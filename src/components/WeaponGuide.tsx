import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n, type Locale, type MessageKey } from "../lib/i18n";
import { WEAPON_STYLES, styleName } from "../lib/styles";
import { parseActionInputs, type InputToken } from "../lib/weaponInputs";
import { conciseActionDesc } from "../lib/conciseDesc";
import type { GameData } from "../types";

interface GuideAction {
  name: string;
  desc: string;
  /** Curated input sequence; overrides parsing the official text. */
  inputs?: InputToken[];
  /** Self-recorded looping clip (scheme C); replaces the input diagram. */
  clip?: string;
  poster?: string;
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


const INPUT_LABEL_KEYS: Record<InputToken["kind"], MessageKey> = {
  tap: "weapons.input.tap",
  hold: "weapons.input.hold",
  release: "weapons.input.release",
  swipe: "weapons.input.swipe",
  "swipe-up": "weapons.input.swipeUp",
  "swipe-down": "weapons.input.swipeDown",
  "swipe-left": "weapons.input.swipeLeft",
  "swipe-right": "weapons.input.swipeRight",
  evade: "weapons.input.evade",
  guard: "weapons.input.guard",
  sp: "weapons.input.sp",
  context: "weapons.input.tap", // unused: context tokens carry their own label
};

function InputSymbol({ token }: { token: InputToken }) {
  const arrow =
    token.kind === "swipe-up" || token.kind === "release"
      ? "↑"
      : token.kind === "swipe-down"
        ? "↓"
        : token.kind === "swipe-left"
          ? "←"
          : token.kind === "swipe-right" || token.kind === "swipe"
            ? "→"
            : null;
  return (
    <span className={`input-symbol input-symbol-${token.kind}`} aria-hidden="true">
      {arrow && <span className="input-arrow">{arrow}</span>}
      {(token.kind === "tap" || token.kind === "hold" || token.kind === "release" || token.kind.startsWith("swipe")) && (
        <span className="input-finger" />
      )}
      {token.kind === "hold" && token.stages && (
        <span className="input-stages">
          {Array.from({ length: token.stages }, (_, index) => (
            <i key={index} style={{ animationDelay: `${index * 0.45}s` }} />
          ))}
        </span>
      )}
      {token.kind === "evade" && <span className="input-evade">⇤ ⇥</span>}
      {token.kind === "guard" && (
        <svg className="input-shield" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3l7 2.5V11c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V5.5L12 3z" />
        </svg>
      )}
      {token.kind === "sp" && <span className="input-sp">SP</span>}
      {token.kind === "context" && <span className="input-context-dot" />}
    </span>
  );
}

function ActionInputs({ tokens, tick }: { tokens: InputToken[]; tick: number }) {
  const { t } = useI18n();
  const active = tokens.length ? tick % tokens.length : 0;
  const labelOf = (token: InputToken) =>
    token.label ??
    (token.kind === "hold" && token.stages
      ? t("weapons.input.holdStages", { stages: token.stages })
      : t(INPUT_LABEL_KEYS[token.kind]));
  return (
    <div className="action-inputs" role="img" aria-label={t("weapons.input.aria", { steps: tokens.map(labelOf).join(" → ") })}>
      <div className="input-stage">
        <InputSymbol key={active} token={tokens[active]} />
      </div>
      <ol className="input-steps">
        {tokens.map((token, index) => (
          <li key={index} className={index === active ? "active" : ""}>
            {labelOf(token)}
          </li>
        ))}
      </ol>
    </div>
  );
}


/** Renders description lines, turning "| a | b |" line groups into a table. */
function DescText({ text }: { text: string }) {
  const blocks: (string | string[][])[] = [];
  for (const line of text.split("\n")) {
    if (line.trim().startsWith("|")) {
      const cells = line.split("|").map((cell) => cell.trim()).filter(Boolean);
      const last = blocks[blocks.length - 1];
      if (Array.isArray(last)) last.push(cells);
      else blocks.push([cells]);
    } else if (line.trim()) {
      blocks.push(line);
    }
  }
  return (
    <>
      {blocks.map((block, index) =>
        Array.isArray(block) ? (
          <table key={index} className="weapon-desc-table">
            <tbody>
              {block.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) =>
                    rowIndex === 0 || cellIndex === 0 ? (
                      <th key={cellIndex}>{cell}</th>
                    ) : (
                      <td key={cellIndex}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <span key={index} className="weapon-desc-line">
            {block}
          </span>
        ),
      )}
    </>
  );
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
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const [weaponType, setWeaponType] = useState(() => {
    const fromUrl = initialParams.get("weapon");
    return data.weaponTypes.some((entry) => entry.id === fromUrl)
      ? (fromUrl as string)
      : (data.weaponTypes[0]?.id ?? "");
  });
  const [tab, setTab] = useState<StyleTab>(() => {
    const fromUrl = initialParams.get("style");
    return fromUrl === "style1" || fromUrl === "style2" ? fromUrl : "base";
  });
  const [tick, setTick] = useState(0);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<string | null>(() => initialParams.get("action"));
  const highlightRef = useRef<HTMLDivElement | null>(null);

  const syncUrl = (weapon: string, style: StyleTab, action: string | null) => {
    const url = new URL(window.location.href);
    url.searchParams.set("weapon", weapon);
    if (style === "base") url.searchParams.delete("style");
    else url.searchParams.set("style", style);
    if (action) url.searchParams.set("action", action);
    else url.searchParams.delete("action");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const chooseWeapon = (weapon: string) => {
    setWeaponType(weapon);
    setHighlight(null);
    syncUrl(weapon, tab, null);
  };
  const chooseTab = (style: StyleTab) => {
    setTab(style);
    setHighlight(null);
    syncUrl(weaponType, style, null);
  };

  useEffect(() => {
    if (highlight && guide) {
      highlightRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlight, guide, weaponType, tab]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 950);
    return () => window.clearInterval(timer);
  }, []);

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

  const searchResults = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle || !guide) return [];
    type Result = { weapon: string; weaponName: string; style: StyleTab; styleName: string; action: string };
    const nameMatches: Result[] = [];
    const sectionMatches: Result[] = [];
    for (const entry of data.weaponTypes) {
      const sections = guide[entry.id]?.[locale];
      if (!sections) continue;
      for (const style of ["base", "style1", "style2"] as StyleTab[]) {
        const styleLabel =
          style === "base"
            ? t("weapons.base")
            : `${t(style === "style1" ? "weapons.style1" : "weapons.style2")} ${
                styleName(entry.id, WEAPON_STYLES[entry.id]?.[style === "style1" ? 0 : 1]?.id, locale) ?? ""
              }`;
        for (const action of sections[style].actions) {
          if (!action.desc.trim()) continue;
          const result = { weapon: entry.id, weaponName: entry.name, style, styleName: styleLabel, action: action.name };
          if (action.name.toLowerCase().includes(needle)) nameMatches.push(result);
          else if (entry.name.toLowerCase().includes(needle) || styleLabel.toLowerCase().includes(needle))
            sectionMatches.push(result);
        }
      }
    }
    return [...nameMatches, ...sectionMatches].slice(0, 12);
  }, [query, guide, data.weaponTypes, locale, t]);

  return (
    <div>
      <div className="page-intro">
        <h1>{t("weapons.title")}</h1>
        <p>{t("weapons.intro")}</p>
      </div>

      <div className="weapon-search">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("weapons.searchPlaceholder")}
          aria-label={t("weapons.searchPlaceholder")}
        />
        {query.trim() && (
          <div className="weapon-search-results">
            {searchResults.length === 0 && <p>{t("weapons.searchNoResults")}</p>}
            {searchResults.map((result) => (
              <button
                key={`${result.weapon}-${result.style}-${result.action}`}
                type="button"
                onClick={() => {
                  setWeaponType(result.weapon);
                  setTab(result.style);
                  setHighlight(result.action);
                  setQuery("");
                  syncUrl(result.weapon, result.style, result.action);
                }}
              >
                <strong>{result.action}</strong>
                <span>
                  {result.weaponName}・{result.styleName}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="weapon-type-row" role="tablist" aria-label={t("weapons.title")}>
        {data.weaponTypes.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={entry.id === weaponType}
            className={`weapon-type-chip${entry.id === weaponType ? " active" : ""}`}
            onClick={() => chooseWeapon(entry.id)}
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
            onClick={() => chooseTab(value)}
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
          {section.intro && (
            <div className="weapon-guide-intro">
              <DescText text={section.intro} />
            </div>
          )}
          {section.actions.length > 0 && (
            <>
              <h3>{t("weapons.actions")}</h3>
              <dl className="weapon-actions">
                {section.actions.map((action, index) => {
                  if (!action.desc.trim()) {
                    return (
                      <div key={index} className="weapon-action-heading">
                        {action.name}
                      </div>
                    );
                  }
                  const tokens = action.inputs ?? parseActionInputs(action.name, action.desc);
                  const concise = conciseActionDesc(action.desc, locale);
                  const expandKey = `${weaponType}-${tab}-${index}`;
                  const isExpanded = expanded.has(expandKey);
                  const shownDesc = isExpanded ? action.desc : concise;
                  return (
                    <div
                      key={index}
                      ref={highlight === action.name ? highlightRef : undefined}
                      className={`weapon-action${tokens.length || action.clip ? " has-inputs" : ""}${
                        highlight === action.name ? " highlighted" : ""
                      }`}
                    >
                      {action.clip ? (
                        <video
                          className="action-clip"
                          src={action.clip}
                          poster={action.poster}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          aria-label={action.name}
                        />
                      ) : tokens.length ? (
                        <ActionInputs tokens={tokens} tick={tick} />
                      ) : null}
                      <div className="weapon-action-text">
                        <dt>{action.name}</dt>
                        <dd>
                          <DescText text={shownDesc} />
                        </dd>
                        {concise !== action.desc && (
                          <button
                            type="button"
                            className="weapon-action-expand"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpanded((prev) => {
                                const next = new Set(prev);
                                if (next.has(expandKey)) next.delete(expandKey);
                                else next.add(expandKey);
                                return next;
                              })
                            }
                          >
                            {t(isExpanded ? "weapons.collapse" : "weapons.expand")}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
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
