import type { View } from "../App";

const NAV: { id: View; label: string }[] = [
  { id: "builder", label: "配裝模擬" },
  { id: "monsters", label: "魔物圖鑑" },
  { id: "skills", label: "技能一覽" },
  { id: "driftstones", label: "漂流石" },
  { id: "about", label: "資料來源" },
];

interface Props {
  view: View;
  onChange: (view: View) => void;
}

export default function Header({ view, onChange }: Props) {
  return (
    <header className="site-header">
      <button className="brand" onClick={() => onChange("builder")} aria-label="回到配裝模擬">
        <span className="brand-mark">
          <span>MHN</span>
        </span>
        <span className="brand-text">
          <strong>配裝模擬器</strong>
          <small>MONSTER HUNTER NOW</small>
        </span>
      </button>

      <nav className="nav" aria-label="主要導覽">
        {NAV.map((item) => (
          <button
            key={item.id}
            className={view === item.id ? "active" : ""}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

    </header>
  );
}
