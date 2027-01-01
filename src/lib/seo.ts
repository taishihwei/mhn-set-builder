import type { Locale } from "./i18n";
import type { View } from "./view";

/**
 * Search/social metadata and stable per-tab URLs.
 *
 * MHNice is a single-page app, so each tab gets a query-string route
 * (for example `?view=monsters&lang=ja`) that can be linked, indexed and
 * measured separately. The community tab is the home page and keeps the
 * clean root URL. Canonical URLs always point at mhnice.pages.dev, even
 * when the GitHub Pages mirror serves the same build.
 */
export const SITE_ORIGIN = "https://mhnice.pages.dev";
export const SITE_NAME = "MHNice";
export const OG_IMAGE_URL = `${SITE_ORIGIN}/icons/icon-512.png`;

export const VIEW_SLUGS: Record<View, string> = {
  community: "builds",
  builder: "builder",
  monsters: "monsters",
  weapons: "weapon-guide",
  skills: "skills",
  driftstones: "driftstones",
  about: "about",
};

const SLUG_TO_VIEW = new Map<string, View>(
  Object.entries(VIEW_SLUGS).map(([view, slug]) => [slug, view as View]),
);

export function parseViewParam(search: string): View | null {
  const slug = new URLSearchParams(search).get("view");
  return slug ? (SLUG_TO_VIEW.get(slug) ?? null) : null;
}

function viewSearch(view: View, locale: Locale): string {
  const params = new URLSearchParams();
  if (view !== "community") params.set("view", VIEW_SLUGS[view]);
  if (locale !== "zh") params.set("lang", locale);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Relative href that also works on the GitHub Pages project path. */
export function viewHref(view: View, locale: Locale): string {
  return `./${viewSearch(view, locale)}`;
}

export function canonicalUrl(view: View, locale: Locale): string {
  return `${SITE_ORIGIN}/${viewSearch(view, locale)}`;
}

interface SeoCopy {
  title: string;
  description: string;
}

export const SEO_COPY: Record<Locale, Record<View, SeoCopy>> = {
  zh: {
    community: {
      title: "MHNice｜Monster Hunter Now 社群配裝與配裝模擬器",
      description:
        "MHNice 收錄台灣玩家 Monster Hunter Now 實戰配裝，每日更新並可一鍵套用；同時提供配裝模擬、魔物圖鑑、武器操作、技能一覽與漂流石期望值計算。",
    },
    builder: {
      title: "配裝模擬器｜MHNice Monster Hunter Now",
      description:
        "依目標技能搜尋 Monster Hunter Now 最佳防具與漂流石組合，或套用結果後逐件手動調整，即時查看技能總等級。",
    },
    monsters: {
      title: "魔物圖鑑｜MHNice Monster Hunter Now",
      description:
        "查詢 Monster Hunter Now 魔物弱點、可破壞部位、RARE6／RARE5 重點部位與可獲得素材，快速規劃狩獵與刷素材目標。",
    },
    weapons: {
      title: "武器操作｜MHNice Monster Hunter Now",
      description:
        "查看 Monster Hunter Now 14 種武器與兩種風格的操作方式、主要動作、實戰技巧與官方示範影片。",
    },
    skills: {
      title: "技能一覽｜MHNice Monster Hunter Now",
      description:
        "查詢 Monster Hunter Now 全部技能的各等級效果，以及提供該技能的武器、防具與漂流石來源。",
    },
    driftstones: {
      title: "漂流石圖鑑與期望值｜MHNice Monster Hunter Now",
      description:
        "查詢 Monster Hunter Now 彩色、純石與神秘漂流石技能池，計算熔煉目標技能的單次機率、期望次數與達成把握。",
    },
    about: {
      title: "資料來源｜MHNice Monster Hunter Now",
      description:
        "MHNice 的 Monster Hunter Now 裝備、魔物、技能與漂流石資料來源、收錄數量與更新說明。",
    },
  },
  en: {
    community: {
      title: "MHNice | Monster Hunter Now Community Builds & Set Builder",
      description:
        "MHNice collects real Monster Hunter Now builds from Taiwan players, updated daily and ready to apply, with a set builder, monster guide, weapon guide, skill list and driftstone calculator.",
    },
    builder: {
      title: "Set Builder | MHNice Monster Hunter Now",
      description:
        "Search for Monster Hunter Now armor and driftstone combinations by target skills, then apply and adjust the result piece by piece.",
    },
    monsters: {
      title: "Monster Guide | MHNice Monster Hunter Now",
      description:
        "Check Monster Hunter Now monster weaknesses, breakable parts, key RARE6 and RARE5 parts, and obtainable materials.",
    },
    weapons: {
      title: "Weapon Guide | MHNice Monster Hunter Now",
      description:
        "Learn controls, key moves and combat tips for all 14 Monster Hunter Now weapon types and their styles, with official videos.",
    },
    skills: {
      title: "Skill List | MHNice Monster Hunter Now",
      description:
        "Browse every Monster Hunter Now skill, its effect at each level, and the weapons, armor and driftstones that provide it.",
    },
    driftstones: {
      title: "Driftstone Guide & Odds | MHNice Monster Hunter Now",
      description:
        "Browse Monster Hunter Now driftstone skill pools and calculate the chance, expected attempts and confidence for melding a target skill.",
    },
    about: {
      title: "Data Sources | MHNice Monster Hunter Now",
      description:
        "Sources, coverage counts and update notes for MHNice Monster Hunter Now equipment, monster, skill and driftstone data.",
    },
  },
  ja: {
    community: {
      title: "MHNice｜Monster Hunter Now コミュニティ装備と装備シミュレーター",
      description:
        "MHNiceは台湾プレイヤーのMonster Hunter Now実戦装備を毎日更新し、ワンタップで適用できます。装備シミュレーター、モンスター図鑑、武器操作、スキル一覧、漂流石計算も利用できます。",
    },
    builder: {
      title: "装備シミュレーター｜MHNice Monster Hunter Now",
      description:
        "目標スキルからMonster Hunter Nowの防具と漂流石の組み合わせを検索し、結果を適用して部位ごとに調整できます。",
    },
    monsters: {
      title: "モンスター図鑑｜MHNice Monster Hunter Now",
      description:
        "Monster Hunter Nowのモンスター弱点、破壊可能部位、RARE6／RARE5の重点部位と入手素材を確認できます。",
    },
    weapons: {
      title: "武器操作｜MHNice Monster Hunter Now",
      description:
        "Monster Hunter Now全14武器と各スタイルの操作方法、主要アクション、実戦のコツと公式動画を確認できます。",
    },
    skills: {
      title: "スキル一覧｜MHNice Monster Hunter Now",
      description:
        "Monster Hunter Nowの全スキル、各レベルの効果、スキルを持つ武器・防具・漂流石を確認できます。",
    },
    driftstones: {
      title: "漂流石図鑑と期待値｜MHNice Monster Hunter Now",
      description:
        "Monster Hunter Nowの漂流石スキルプールを確認し、目標スキルを錬成できる確率、期待回数と達成見込みを計算できます。",
    },
    about: {
      title: "データ出典｜MHNice Monster Hunter Now",
      description:
        "MHNiceのMonster Hunter Now装備、モンスター、スキル、漂流石データの出典、収録数と更新情報です。",
    },
  },
};

const OG_LOCALES: Record<Locale, string> = {
  zh: "zh_TW",
  en: "en_US",
  ja: "ja_JP",
};

const HREFLANGS: { locale: Locale; hreflang: string }[] = [
  { locale: "zh", hreflang: "zh-Hant" },
  { locale: "en", hreflang: "en" },
  { locale: "ja", hreflang: "ja" },
];

function setMeta(doc: Document, selector: string, attributes: Record<string, string>) {
  let element = doc.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = doc.createElement("meta");
    doc.head.appendChild(element);
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
}

function setLink(doc: Document, selector: string, attributes: Record<string, string>) {
  let element = doc.head.querySelector<HTMLLinkElement>(selector);
  if (!element) {
    element = doc.createElement("link");
    doc.head.appendChild(element);
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
}

/** Keep title, canonical, social cards and hreflang in sync with the tab. */
export function applySeoMetadata(doc: Document, view: View, locale: Locale) {
  const copy = SEO_COPY[locale][view];
  const canonical = canonicalUrl(view, locale);
  doc.title = copy.title;
  doc.documentElement.lang = locale === "zh" ? "zh-Hant" : locale;

  setMeta(doc, 'meta[name="description"]', { name: "description", content: copy.description });
  setMeta(doc, 'meta[name="robots"]', {
    name: "robots",
    content: "index,follow,max-image-preview:large",
  });
  setLink(doc, 'link[rel="canonical"]', { rel: "canonical", href: canonical });

  setMeta(doc, 'meta[property="og:type"]', { property: "og:type", content: "website" });
  setMeta(doc, 'meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  setMeta(doc, 'meta[property="og:title"]', { property: "og:title", content: copy.title });
  setMeta(doc, 'meta[property="og:description"]', {
    property: "og:description",
    content: copy.description,
  });
  setMeta(doc, 'meta[property="og:url"]', { property: "og:url", content: canonical });
  setMeta(doc, 'meta[property="og:image"]', { property: "og:image", content: OG_IMAGE_URL });
  setMeta(doc, 'meta[property="og:image:alt"]', {
    property: "og:image:alt",
    content: "MHNice Monster Hunter Now",
  });
  setMeta(doc, 'meta[property="og:locale"]', {
    property: "og:locale",
    content: OG_LOCALES[locale],
  });

  setMeta(doc, 'meta[name="twitter:card"]', {
    name: "twitter:card",
    content: "summary_large_image",
  });
  setMeta(doc, 'meta[name="twitter:title"]', { name: "twitter:title", content: copy.title });
  setMeta(doc, 'meta[name="twitter:description"]', {
    name: "twitter:description",
    content: copy.description,
  });
  setMeta(doc, 'meta[name="twitter:image"]', { name: "twitter:image", content: OG_IMAGE_URL });

  for (const { locale: alternateLocale, hreflang } of HREFLANGS) {
    setLink(doc, `link[rel="alternate"][hreflang="${hreflang}"]`, {
      rel: "alternate",
      hreflang,
      href: canonicalUrl(view, alternateLocale),
    });
  }
  setLink(doc, 'link[rel="alternate"][hreflang="x-default"]', {
    rel: "alternate",
    hreflang: "x-default",
    href: canonicalUrl(view, "zh"),
  });
}
