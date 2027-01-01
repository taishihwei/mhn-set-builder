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
import { resolveInitialView, type View } from "./lib/view";
import { applySeoMetadata, parseViewParam, VIEW_SLUGS } from "./lib/seo";
import { trackEvent } from "./lib/analytics";

export type { View };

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

function initialView(): View {
  try {
    return resolveInitialView({
      hasSharedBuild: buildFromLocation() !== null,
      hash: window.location.hash,
      ownHash: window.localStorage.getItem(SYNCED_HASH_KEY),
      storedView: window.localStorage.getItem(VIEW_STORAGE_KEY),
      requestedView: parseViewParam(window.location.search),
    });
  } catch {
    // storage unavailable; fall through to the default landing page
    return "community";
  }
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
  const localeRef = useRef(locale);
  localeRef.current = locale;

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

  const navigate = useCallback(
    (next: View, mode: "push" | "replace" = "push", buildOverride?: Build) => {
      setView(next);
      const url = new URL(window.location.href);
      if (next === "community") url.searchParams.delete("view");
      else url.searchParams.set("view", VIEW_SLUGS[next]);
      if (locale === "zh") url.searchParams.delete("lang");
      else url.searchParams.set("lang", locale);
      const activeBuild = buildOverride ?? build;
      url.hash =
        next === "builder" &&
        (activeBuild.weapon || Object.values(activeBuild.armor).some(Boolean))
          ? `#b=${encodeBuild(activeBuild)}`
          : "";
      window.history[mode === "push" ? "pushState" : "replaceState"](
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    },
    [build, locale],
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
    applySeoMetadata(document, view, locale);
  }, [locale, view]);

  // Normalize the address bar to the current tab/language while preserving
  // campaign parameters (utm_*) for traffic attribution. Explicit tab
  // clicks use navigate() above and push a history entry; this effect only
  // replaces the current entry for initial loads and language changes.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (view === "community") url.searchParams.delete("view");
    else url.searchParams.set("view", VIEW_SLUGS[view]);
    if (locale === "zh") url.searchParams.delete("lang");
    else url.searchParams.set("lang", locale);
    if (view !== "builder") url.hash = "";
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [locale, view]);

  useEffect(() => {
    trackEvent("tab_view", view, localeRef.current);
  }, [view]);

  // Remember the current tab so reloads and the home-screen shortcut land
  // back on it instead of treating our own synced #b= hash as a shared link.
  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, view);
    } catch {
      // storage unavailable; landing page just falls back to community
    }
  }, [view]);

  // Keep the builder URL in sync so a build can be shared simply by
  // copying the link. Other tabs deliberately drop the build hash so a
  // copied monster/skill URL cannot be mistaken for a shared build.
  useEffect(() => {
    if (view !== "builder") return;
    const hash = build.weapon || Object.values(build.armor).some(Boolean) ? `#b=${encodeBuild(build)}` : "";
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    try {
      window.localStorage.setItem(SYNCED_HASH_KEY, hash);
    } catch {
      // storage unavailable; see initialView fallback
    }
  }, [build, view]);

  useEffect(() => {
    const onHashChange = () => {
      const shared = buildFromLocation();
      if (shared) {
        setBuild(shared);
        setView("builder");
        notify(translate(locale, "app.sharedLoaded"));
      }
    };
    const onPopState = () => {
      const shared = buildFromLocation();
      if (shared) setBuild(shared);
      setView(parseViewParam(window.location.search) ?? (shared ? "builder" : "community"));
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onPopState);
    };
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
        <Header view={view} onChange={(next) => navigate(next)} />

        <main className="page">
          {view === "builder" && (
            <Builder
              data={data}
              build={build}
              onChange={setBuild}
              notify={notify}
              focusManualKey={focusManualKey}
              onPublished={(id) => {
                trackEvent("publish_build", "builder", locale);
                setCommunityHighlight(id);
                navigate("community");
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
                trackEvent("apply_community_build", "community", locale);
                setBuild(applied);
                setFocusManualKey((key) => key + 1);
                navigate("builder", "push", applied);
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
