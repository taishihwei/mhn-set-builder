import { useEffect, type ReactNode } from "react";
import { useI18n } from "../lib/i18n";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}

export default function Modal({ title, onClose, children, actions }: Props) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const updateViewportHeight = () => {
      const height = window.visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty("--visual-viewport-height", `${height}px`);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    updateViewportHeight();
    window.visualViewport?.addEventListener("resize", updateViewportHeight);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      window.visualViewport?.removeEventListener("resize", updateViewportHeight);
      document.documentElement.style.removeProperty("--visual-viewport-height");
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {actions}
            <button
              type="button"
              className="btn btn-ghost btn-sm modal-close"
              onClick={onClose}
              aria-label={t("common.close")}
              title={t("common.close")}
            >
              ✕
            </button>
          </div>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
