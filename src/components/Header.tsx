import type { View } from "../App";
import { LOCALES, useI18n, type Locale, type MessageKey } from "../lib/i18n";
import { viewHref } from "../lib/seo";

const NAV: { id: View; labelKey: MessageKey }[] = [
  { id: "community", labelKey: "nav.community" },
  { id: "builder", labelKey: "nav.builder" },
  { id: "monsters", labelKey: "nav.monsters" },
  { id: "weapons", labelKey: "nav.weapons" },
  { id: "skills", labelKey: "nav.skills" },
  { id: "driftstones", labelKey: "nav.driftstones" },
  { id: "about", labelKey: "nav.about" },
];

interface Props {
  view: View;
  onChange: (view: View) => void;
}

export default function Header({ view, onChange }: Props) {
  const { locale, t, setLocale } = useI18n();
  const navigate = (event: React.MouseEvent<HTMLAnchorElement>, next: View) => {
    // Keep real hrefs for crawlers / open-in-new-tab, but preserve the
    // single-page app state for an ordinary click.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onChange(next);
  };

  return (
    <header className="site-header">
      <a
        className="brand"
        href={viewHref("community", locale)}
        onClick={(event) => navigate(event, "community")}
        aria-label={t("nav.brandAria")}
      >
        <span className="brand-mark">
          <span>MHN</span>
        </span>
        <span className="brand-text">
          <strong>{t("nav.brand")}</strong>
          <small>MONSTER HUNTER NOW</small>
        </span>
      </a>

      <nav className="nav" aria-label={t("nav.aria")}>
        {NAV.map((item) => (
          <a
            key={item.id}
            href={viewHref(item.id, locale)}
            className={view === item.id ? "active" : ""}
            aria-current={view === item.id ? "page" : undefined}
            onClick={(event) => navigate(event, item.id)}
          >
            {t(item.labelKey)}
          </a>
        ))}
      </nav>

      <label className="lang-switch">
        <span aria-hidden="true">🌐</span>
        <select
          aria-label={t("nav.language")}
          value={locale}
          onChange={(event) => setLocale(event.target.value as Locale)}
        >
          {LOCALES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>
    </header>
  );
}
