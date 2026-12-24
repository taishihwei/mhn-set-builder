import { useEffect, useState } from "react";
import ManualBuild from "./ManualBuild";
import SkillSearch from "./SkillSearch";
import type { Build, GameData } from "../types";
import { useI18n } from "../lib/i18n";

interface Props {
  data: GameData;
  build: Build;
  onChange: (build: Build) => void;
  notify: (message: string) => void;
  /** Increment to force manual mode (e.g. applying a community build). */
  focusManualKey?: number;
  onPublished?: (id: string) => void;
}

export default function Builder({ data, build, onChange, notify, focusManualKey = 0, onPublished }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"search" | "manual">("search");

  useEffect(() => {
    if (focusManualKey > 0) setMode("manual");
  }, [focusManualKey]);

  const applyResult = (applied: Build) => {
    onChange(applied);
    setMode("manual");
    notify(t("builder.applied"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <div className="page-intro">
        <h1>{t("builder.title")}</h1>
        <p>{t("builder.intro")}</p>
      </div>

      <div className="builder-mode-tabs" role="tablist" aria-label={t("builder.modeAria")}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "search"}
          className={mode === "search" ? "on" : ""}
          onClick={() => setMode("search")}
        >
          {t("builder.modeSearch")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          className={mode === "manual" ? "on" : ""}
          onClick={() => setMode("manual")}
        >
          {t("builder.modeManual")}
        </button>
      </div>

      <div hidden={mode !== "search"}>
        <SkillSearch data={data} build={build} onApply={applyResult} onChange={onChange} />
      </div>
      {mode === "manual" && (
        <ManualBuild data={data} build={build} onChange={onChange} notify={notify} onPublished={onPublished} />
      )}
    </div>
  );
}
