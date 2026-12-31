import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "./components/Header";
import Builder from "./components/Builder";
import MonsterGuide from "./components/MonsterGuide";
import WeaponGuide from "./components/WeaponGuide";
import SkillGuide from "./components/SkillGuide";
import DriftGuide from "./components/DriftGuide";
import CommunityBuilds from "./components/CommunityBuilds";
import AboutView from "./components/AboutView";
import { buildFromLocation, emptyBuild, encodeBuild, loadGameData } from "./lib/game";
import {
  detectLocale,
  I18nProvider,
  LOCALE_STORAGE_KEY,
  translate,
  type Locale,
} from "./lib/i18n";
import { applyLocale, loadLocaleOverlay, type LocaleOverlay } from "./lib/localeData";
import type { Build, GameData } from "./types";

export type View = "builder" | "monsters" | "weapons" | "skills" | "driftstones" | "community" | "about";

function initialLocale(): Locale {
  try {
    return detectLocale(
      window.location.search,
      window.localStorage.getItem(LOCALE_STORAGE_KEY),
      window.navigator.language,
    );
  } catch {
    return "zh";
  }
}

const VIEW_STORAGE_KEY = "mhn-view";
const SYNCED_HASH_KEY = "mhn-synced-hash";
const VIEWS: View[] = ["builder", "monsters", "weapons", "skills", "driftstones", "community", "about"];

function initialView(): View {
  try {
    // A #b= hash we synced ourselves (reload / home-screen shortcut captured
    // after editing a build) is not a shared link: restore the last view.
    // A foreign #b= link still opens the builder.
    const shared = buildFromLocation();
    const ownHash = window.localStorage.getItem(SYNCED_HASH_KEY);
    if (shared && window.location.hash !== ownHash) return "builder";
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY) as View | null;
    if (stored && VIEWS.includes(stored)) return stored;
  } catch {
    // storage unavailable; fall through to the default landing page
  }
  return "community";
}

export default function App() {
  const [baseData, setBaseData] = useState<GameData | null>(null);
  const [overlay, setOverlay] = useState<LocaleOverlay | null>(null);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [error, setError] = useState("");
  // Landing page is the community builds (or the last view); see initialView.
  const [view, setView] = useState<View>(initialView);
  const [build, setBuild] = useState<Build>(() => buildFromLocation() ?? emptyBuild());
  const [toast, setToast] = useState("");
  const [communityHighlight, setCommunityHighlight] = useState<string | null>(null);
  const [focusManualKey, setFocusManualKey] = useState(0);
  const toastTimer = useRef<number>();

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  const t = useCallback(
    (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    [locale],
  );

  useEffect(() => {
    loadGameData()
      .then(setBaseData)
      .catch((err: Error) => setError(err.message));
  }, []);

  // Lazy-load the name overlay for non-zh locales; zh needs none because
  // game.json already carries the zh text. On failure, fall back to zh.
  useEffect(() => {
    if (locale === "zh") {
      setOverlay(null);
      return;
    }
    let cancelled = false;
    loadLocaleOverlay(locale)
      .then((loaded) => {
        if (!cancelled) setOverlay(loaded);
      })
      .catch(() => {
        if (cancelled) return;
        setOverlay(null);
        setLocaleState("zh");
        notify(translate("zh", locale === "ja" ? "app.localeLoadFailedJa" : "app.localeLoadFailed"));
      });
    return () => {
      cancelled = true;
    };
  }, [locale, notify]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      /* storage may be unavailable in private mode */
    }
    // Sync ?lang= without touching the #b= share hash.
    const url = new URL(window.location.href);
    if (next === "zh") url.searchParams.delete("lang");
    else url.searchParams.set("lang", next);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  useEffect(() => {
    document.documentElement.lang =
      locale === "en" ? "en" : locale === "ja" ? "ja" : "zh-Hant";
    document.title =
      locale === "en"
        ? "MHN Set Builder | Monster Hunter Now Equipment Calculator"
        : locale === "ja"
          ? "MHN 装備シミュレーター｜Monster Hunter Now 装備構成計算"
          : "MHN 配裝模擬器｜Monster Hunter Now 裝備組合計算";
  }, [locale]);

  // Remember the current tab so reloads and the home-screen shortcut land
  // back on it instead of treating our own synced #b= hash as a shared link.
  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, view);
    } catch {
      // storage unavailable; landing page just falls back to community
    }
  }, [view]);

  // Keep the URL in sync so a build can be shared simply by copying the link.
  useEffect(() => {
    const hash = build.weapon || Object.values(build.armor).some(Boolean) ? `#b=${encodeBuild(build)}` : "";
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    try {
      window.localStorage.setItem(SYNCED_HASH_KEY, hash);
    } catch {
      // storage unavailable; see initialView fallback
    }
  }, [build]);

  useEffect(() => {
    const onHashChange = () => {
      const shared = buildFromLocation();
      if (shared) {
        setBuild(shared);
        setView("builder");
        notify(translate(locale, "app.sharedLoaded"));
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [locale, notify]);

  const data = useMemo(
    () =>
      baseData && overlay && overlay.locale === locale
        ? applyLocale(baseData, overlay)
        : baseData,
    [baseData, overlay, locale],
  );
  const counts = useMemo(() => data?.meta.counts, [data]);
  const i18n = useMemo(() => ({ locale, t, setLocale }), [locale, t, setLocale]);

  if (error) {
    return (
      <div className="loading-screen">
        <div>
          <div className="loading-mark" />
          <h1>{t("app.loadFailed")}</h1>
          <p style={{ color: "var(--muted)" }}>{t("app.loadErrorDetail", { status: error })}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="loading-screen">
        <div>
          <div className="loading-mark" />
          <h1>{t("app.title")}</h1>
          <p style={{ color: "var(--muted)", letterSpacing: "0.2em", fontSize: 12 }}>{t("app.loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <I18nProvider value={i18n}>
      <div className="app-shell">
        <Header view={view} onChange={setView} />

        <main className="page">
          {view === "builder" && (
            <Builder
              data={data}
              build={build}
              onChange={setBuild}
              notify={notify}
              focusManualKey={focusManualKey}
              onPublished={(id) => {
                setCommunityHighlight(id);
                setView("community");
              }}
            />
          )}
          {view === "monsters" && <MonsterGuide data={data} />}
          {view === "weapons" && <WeaponGuide data={data} />}
          {view === "skills" && <SkillGuide data={data} />}
          {view === "driftstones" && <DriftGuide data={data} />}
          {view === "community" && (
            <CommunityBuilds
              data={data}
              highlightId={communityHighlight}
              notify={notify}
              onApply={(applied) => {
                setBuild(applied);
                setFocusManualKey((key) => key + 1);
                setView("builder");
                notify(t("builder.applied"));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
          {view === "about" && <AboutView data={data} counts={counts ?? {}} />}
        </main>

        <footer className="footer">
          <div>{t("app.footer1")}</div>
          <div>{t("app.footer2")}</div>
        </footer>

        {toast && <div className="toast">{toast}</div>}
      </div>
    </I18nProvider>
  );
}
