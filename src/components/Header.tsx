import type { View } from "../App";
import { LOCALES, useI18n, type Locale, type MessageKey } from "../lib/i18n";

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
  return (
    <header className="site-header">
      <button className="brand" onClick={() => onChange("community")} aria-label={t("nav.brandAria")}>
        <span className="brand-mark">
          <span>MHN</span>
        </span>
        <span className="brand-text">
          <strong>{t("nav.brand")}</strong>
          <small>MONSTER HUNTER NOW</small>
        </span>
      </button>

      <nav className="nav" aria-label={t("nav.aria")}>
        {NAV.map((item) => (
          <button
            key={item.id}
            className={view === item.id ? "active" : ""}
            onClick={() => onChange(item.id)}
          >
            {t(item.labelKey)}
          </button>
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
