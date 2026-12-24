import Modal from "./Modal";
import { describeWeapon } from "../lib/game";
import type { GameData, SavedBuild } from "../types";
import { useI18n } from "../lib/i18n";

interface Props {
  data: GameData;
  builds: SavedBuild[];
  onClose: () => void;
  onLoad: (build: SavedBuild) => void;
  onDelete: (savedId: string) => void;
  onPublish?: (build: SavedBuild) => void;
}

export default function SavedDrawer({ data, builds, onClose, onLoad, onDelete, onPublish }: Props) {
  const { locale, t } = useI18n();
  return (
    <Modal title={t("saved.title")} onClose={onClose}>
      {builds.length === 0 && <div className="empty-hint">{t("saved.empty")}<br />{t("saved.emptyHint")}</div>}
      <div className="saved-list">
        {builds.map((entry) => {
          const parts = Object.values(entry.armor).filter(Boolean).length;
          return (
            <div key={entry.savedId} className="saved-item">
              <div style={{ minWidth: 0 }}>
                <strong>{entry.name}</strong>
                <span>
                  {describeWeapon(entry.weapon, data, locale)}・{t("saved.armorCount", { count: parts })}
                  {entry.target ? `・${t("saved.target", { name: data.monsters.find((m) => m.id === entry.target)?.name ?? "" })}` : ""}
                </span>
                <span style={{ display: "block" }}>
                  {t("saved.updatedAt", { date: new Date(entry.updatedAt).toLocaleString(locale === "en" ? "en-US" : locale === "ja" ? "ja-JP" : "zh-TW", { hour12: false }) })}
                </span>
              </div>
              <div className="saved-actions">
                <button className="btn btn-sm" onClick={() => onLoad(entry)}>
                  {t("saved.load")}
                </button>
                {onPublish && (
                  <button className="btn btn-ghost btn-sm" onClick={() => onPublish(entry)}>
                    {t("community.publish")}
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => onDelete(entry.savedId)}>
                  {t("saved.delete")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
