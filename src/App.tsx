import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "./components/Header";
import Builder from "./components/Builder";
import MonsterGuide from "./components/MonsterGuide";
import SkillGuide from "./components/SkillGuide";
import AboutView from "./components/AboutView";
import { emptyBuild, encodeBuild, loadGameData, sharedFromLocation } from "./lib/game";
import type { SharedSearch } from "./lib/game";
import type { Build, GameData } from "./types";

export type View = "builder" | "monsters" | "skills" | "about";

export default function App() {
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("builder");
  const [shared, setShared] = useState(() => sharedFromLocation());
  const [sharedNonce, setSharedNonce] = useState(0);
  const [build, setBuild] = useState<Build>(() => shared?.build ?? emptyBuild());
  const [search, setSearch] = useState<SharedSearch>(() => ({
    targets: shared?.targets ?? [],
    options: shared?.options ?? { includeWeaponSkills: false, includeDrifts: true },
  }));
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number>();

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  useEffect(() => {
    loadGameData()
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  // Keep the URL in sync so a build (and its search targets) can be shared
  // simply by copying the link.
  useEffect(() => {
    const hasContent = build.weapon || Object.values(build.armor).some(Boolean) || search.targets.length;
    const hash = hasContent ? `#b=${encodeBuild(build, search)}` : "";
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
  }, [build, search]);

  const onSearchChange = useCallback((next: SharedSearch) => setSearch(next), []);

  useEffect(() => {
    const onHashChange = () => {
      const next = sharedFromLocation();
      if (next) {
        setShared(next);
        setSharedNonce((nonce) => nonce + 1);
        setBuild(next.build);
        setSearch({ targets: next.targets, options: next.options });
        setView("builder");
        notify("已載入分享的配裝");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [notify]);

  const counts = useMemo(() => data?.meta.counts, [data]);

  if (error) {
    return (
      <div className="loading-screen">
        <div>
          <div className="loading-mark" />
          <h1>資料載入失敗</h1>
          <p style={{ color: "var(--muted)" }}>{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="loading-screen">
        <div>
          <div className="loading-mark" />
          <h1>MHN 配裝模擬器</h1>
          <p style={{ color: "var(--muted)", letterSpacing: "0.2em", fontSize: 12 }}>正在裝填裝備資料…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Header
        view={view}
        onChange={setView}
      />

      <main className="page">
        {view === "builder" && (
          <Builder
            key={sharedNonce}
            data={data}
            build={build}
            initialSearch={shared ? { targets: shared.targets, options: shared.options } : null}
            onChange={setBuild}
            onSearchChange={onSearchChange}
            notify={notify}
          />
        )}
        {view === "monsters" && (
          <MonsterGuide data={data} />
        )}
        {view === "skills" && <SkillGuide data={data} />}
        {view === "about" && <AboutView data={data} counts={counts ?? {}} />}
      </main>

      <footer className="footer">
        <div>MHN 配裝模擬器・非官方工具，資料整理自 Monster Hunter Now 官方繁中網站（monsterhunternow.com/zh）。</div>
        <div>Monster Hunter Now 為 Capcom／Niantic 商標，本站與其無隸屬關係。</div>
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
