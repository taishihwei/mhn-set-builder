import Modal from "./Modal";
import { describeWeapon } from "../lib/game";
import type { GameData, SavedBuild } from "../types";

interface Props {
  data: GameData;
  builds: SavedBuild[];
  onClose: () => void;
  onLoad: (build: SavedBuild) => void;
  onDelete: (savedId: string) => void;
}

export default function SavedDrawer({ data, builds, onClose, onLoad, onDelete }: Props) {
  return (
    <Modal title="我的配裝" onClose={onClose}>
      {builds.length === 0 && <div className="empty-hint">還沒有儲存的配裝。<br />在配裝頁面設定好裝備後按下「儲存配裝」。</div>}
      <div className="saved-list">
        {builds.map((entry) => {
          const parts = Object.values(entry.armor).filter(Boolean).length;
          return (
            <div key={entry.savedId} className="saved-item">
              <div style={{ minWidth: 0 }}>
                <strong>{entry.name}</strong>
                <span>
                  {describeWeapon(entry.weapon, data)}・{parts} 件防具
                  {entry.target ? `・目標：${data.monsters.find((m) => m.id === entry.target)?.name ?? ""}` : ""}
                </span>
                <span style={{ display: "block" }}>
                  更新於 {new Date(entry.updatedAt).toLocaleString("zh-TW", { hour12: false })}
                </span>
              </div>
              <div className="saved-actions">
                <button className="btn btn-sm" onClick={() => onLoad(entry)}>
                  載入
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => onDelete(entry.savedId)}>
                  刪除
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
