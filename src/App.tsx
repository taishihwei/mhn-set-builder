import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "./components/Header";
import Builder from "./components/Builder";
import MonsterGuide from "./components/MonsterGuide";
import SkillGuide from "./components/SkillGuide";
import AboutView from "./components/AboutView";
import SavedDrawer from "./components/SavedDrawer";
import { buildFromLocation, emptyBuild, encodeBuild, loadGameData, loadSavedBuilds, persistSavedBuilds } from "./lib/game";
import type { Build, GameData, SavedBuild } from "./types";

export type View = "builder" | "monsters" | "skills" | "about";

export default function App() {
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("builder");
  const [build, setBuild] = useState<Build>(() => buildFromLocation() ?? emptyBuild());
  const [saved, setSaved] = useState<SavedBuild[]>(() => loadSavedBuilds());
  const [savedOpen, setSavedOpen] = useState(false);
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

  // Keep the URL in sync so a build can be shared simply by copying the link.
  useEffect(() => {
    const hash = build.weapon || Object.values(build.armor).some(Boolean) ? `#b=${encodeBuild(build)}` : "";
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
  }, [build]);

  useEffect(() => {
    const onHashChange = () => {
      const shared = buildFromLocation();
      if (shared) {
        setBuild(shared);
        setView("builder");
        notify("已載入分享的配裝");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [notify]);

  const saveBuild = useCallback(
    (name: string, sourceBuild: Build = build) => {
      const trimmed = name.trim() || "未命名配裝";
      const entry: SavedBuild = {
        ...sourceBuild,
        name: trimmed,
        savedId: `${Date.now()}`,
        updatedAt: Date.now(),
      };
      const next = [entry, ...saved.filter((item) => item.name !== trimmed)].slice(0, 50);
      setSaved(next);
      persistSavedBuilds(next);
      if (sourceBuild === build) setBuild((current) => ({ ...current, name: trimmed }));
      notify(`已儲存「${trimmed}」`);
    },
    [build, notify, saved],
  );

  const deleteBuild = useCallback(
    (savedId: string) => {
      const next = saved.filter((item) => item.savedId !== savedId);
      setSaved(next);
      persistSavedBuilds(next);
    },
    [saved],
  );

  const saveSearchResult = useCallback((resultBuild: Build) => {
    saveBuild(resultBuild.name || "搜尋結果配裝", resultBuild);
  }, [saveBuild]);

  const shareBuild = useCallback(async (sourceBuild: Build = build) => {
    const url = `${window.location.origin}${window.location.pathname}#b=${encodeBuild(sourceBuild)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify("分享連結已複製");
    } catch {
      window.prompt("複製此連結分享配裝", url);
    }
  }, [build, notify]);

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
        savedCount={saved.length}
        onOpenSaved={() => setSavedOpen(true)}
      />

      <main className="page">
        {view === "builder" && (
          <Builder
            data={data}
            build={build}
            onChange={setBuild}
            onSave={saveBuild}
            onShare={shareBuild}
            onSaveBuild={saveSearchResult}
            onShareBuild={shareBuild}
          />
        )}
        {view === "monsters" && (
          <MonsterGuide
            data={data}
            onTarget={(id: string) => {
              setBuild((current) => ({ ...current, target: id }));
              setView("builder");
              notify("已設為狩獵目標");
            }}
          />
        )}
        {view === "skills" && <SkillGuide data={data} />}
        {view === "about" && <AboutView data={data} counts={counts ?? {}} />}
      </main>

      <footer className="footer">
        <div>MHN 配裝模擬器・非官方工具，資料整理自 Monster Hunter Now 官方繁中網站（monsterhunternow.com/zh）。</div>
        <div>Monster Hunter Now 為 Capcom／Niantic 商標，本站與其無隸屬關係。</div>
      </footer>

      {savedOpen && (
        <SavedDrawer
          data={data}
          builds={saved}
          onClose={() => setSavedOpen(false)}
          onLoad={(entry: SavedBuild) => {
            setBuild({
              name: entry.name,
              weapon: entry.weapon,
              armor: entry.armor,
              target: entry.target,
            });
            setView("builder");
            setSavedOpen(false);
            notify(`已載入「${entry.name}」`);
          }}
          onDelete={deleteBuild}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
