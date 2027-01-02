#!/usr/bin/env node
/**
 * Prerender static entity landing pages into dist/ after `vite build`.
 *
 * MHNice is an SPA, so search engines only saw the seven tab URLs. This
 * generates one crawlable page per monster / weapon-style / skill /
 * driftstone in zh (root), en (/en/) and ja (/ja/), each with its own
 * title/description/canonical/hreflang/OG, real content from the same
 * public/data JSON the SPA uses, and a CTA deep-linking into the SPA.
 * It also rewrites dist/sitemap.xml with the 21 tab URLs plus every
 * landing page. Canonicals always point at mhnice.pages.dev.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SITE_ORIGIN = "https://mhnice.pages.dev";
const OG_IMAGE = `${SITE_ORIGIN}/icons/icon-512.png`;
export const LOCALES = ["zh", "en", "ja"];
const HTML_LANG = { zh: "zh-Hant", en: "en", ja: "ja" };

const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const localePrefix = (locale) => (locale === "zh" ? "" : `${locale}/`);
const langParam = (locale) => (locale === "zh" ? "" : `&lang=${locale}`);

/** Weapon type id -> URL slug, e.g. INSECT_GLAIVE -> insect-glaive. */
export const weaponSlug = (typeId) => typeId.toLowerCase().replaceAll("_", "-");

const COPY = {
  zh: {
    monsterTitle: (n) => `${n}弱點・可破壞部位・素材｜MHNice 魔物圖鑑`,
    monsterDesc: (n, weak, habitat) =>
      `Monster Hunter Now ${n}的弱點屬性（${weak}）、可破壞部位、棲息地（${habitat}）與可獲得素材一覽，附 MHNice 魔物圖鑑與配裝模擬入口。`,
    weaponTitle: (w, s) => `${w}・${s}操作方法與主要動作｜MHNice 武器操作`,
    weaponDesc: (w, s) =>
      `Monster Hunter Now ${w}${s}的操作方式、主要動作說明與實戰技巧，附按法動畫與官方示範影片入口。`,
    skillTitle: (n) => `${n}技能效果與等級｜MHNice 技能一覽`,
    skillDesc: (n, max) => `Monster Hunter Now 技能「${n}」Lv1–${max} 各等級效果一覽，附配裝模擬與漂流石入口。`,
    driftTitle: (n) => `${n}可鑲嵌技能與機率｜MHNice 漂流石`,
    driftDesc: (n) => `Monster Hunter Now ${n}可鑲嵌的技能與出現機率一覽，附漂流石期望值計算入口。`,
    weakness: "弱點屬性", element: "魔物屬性", habitat: "棲息地", species: "種族",
    parts: "可破壞部位", items: "可獲得素材", rarity: "RARE", intro: "介紹", tips: "狩獵提示",
    severOnly: "只能切斷", noParts: "無可破壞部位", none: "無",
    actions: "主要動作", combatTips: "實戰技巧", baseStyle: "無風格",
    styleLabel: (i, n) => `風格${i === 0 ? "①" : "②"}・${n}`,
    maxLevel: "最高等級", category: "分類", level: "等級", effect: "效果",
    driftSkills: "可鑲嵌技能", probability: "機率", unknownProb: "機率未公開",
    unknownNote: "完整技能池與機率未公開，只列官方注目技能。",
    points: "煉成所需點數",
    ctaMonster: "在 MHNice 魔物圖鑑開啟", ctaWeapon: "在 MHNice 武器操作開啟",
    ctaSkill: "在 MHNice 技能一覽開啟", ctaDrift: "在 MHNice 漂流石開啟",
    relatedMonsters: "其他魔物", relatedWeapons: "其他武器操作",
    relatedSkills: "同分類技能", relatedDrift: "其他漂流石",
    backMonsters: "魔物圖鑑列表", backWeapons: "武器操作列表",
    backSkills: "技能一覽列表", backDrift: "漂流石列表", home: "MHNice 首頁・社群配裝",
  },
  en: {
    monsterTitle: (n) => `${n} Weakness, Breakable Parts & Materials | MHNice Monster Guide`,
    monsterDesc: (n, weak, habitat) =>
      `Monster Hunter Now ${n}: weakness (${weak}), breakable parts, habitat (${habitat}) and materials, with links to the MHNice monster guide and set builder.`,
    weaponTitle: (w, s) => `${w} ${s} Controls & Moves | MHNice Weapon Guide`,
    weaponDesc: (w, s) =>
      `How to play ${w} (${s}) in Monster Hunter Now: controls, main moves and combat tips, with animated input diagrams and official videos.`,
    skillTitle: (n) => `${n} Skill Effects by Level | MHNice Skills`,
    skillDesc: (n, max) => `Monster Hunter Now skill ${n}: effects at Lv1–${max}, with links to the set builder and driftstones.`,
    driftTitle: (n) => `${n} Skills & Probabilities | MHNice Driftstones`,
    driftDesc: (n) => `Skills and probabilities for the ${n} in Monster Hunter Now, with an expected-value calculator.`,
    weakness: "Weakness", element: "Element", habitat: "Habitat", species: "Species",
    parts: "Breakable Parts", items: "Materials", rarity: "RARE", intro: "About", tips: "Hunting Tips",
    severOnly: "Sever only", noParts: "No breakable parts", none: "None",
    actions: "Main Moves", combatTips: "Combat Tips", baseStyle: "No Style",
    styleLabel: (i, n) => `Style ${i + 1} · ${n}`,
    maxLevel: "Max Level", category: "Category", level: "Level", effect: "Effect",
    driftSkills: "Possible Skills", probability: "Probability", unknownProb: "Not disclosed",
    unknownNote: "Full skill pool and probabilities are not disclosed; only officially highlighted skills are listed.",
    points: "Melding Points",
    ctaMonster: "Open in MHNice Monster Guide", ctaWeapon: "Open in MHNice Weapon Guide",
    ctaSkill: "Open in MHNice Skills", ctaDrift: "Open in MHNice Driftstones",
    relatedMonsters: "More Monsters", relatedWeapons: "More Weapon Guides",
    relatedSkills: "Skills in This Category", relatedDrift: "More Driftstones",
    backMonsters: "Monster Guide", backWeapons: "Weapon Guide",
    backSkills: "All Skills", backDrift: "All Driftstones", home: "MHNice Home · Community Builds",
  },
  ja: {
    monsterTitle: (n) => `${n}の弱点・破壊可能部位・素材｜MHNice モンスター図鑑`,
    monsterDesc: (n, weak, habitat) =>
      `モンスターハンターNow ${n}の弱点属性（${weak}）、破壊可能部位、生息地（${habitat}）と入手素材一覧。MHNiceモンスター図鑑と装備シミュレーターへの入口付き。`,
    weaponTitle: (w, s) => `${w}・${s}の操作方法と主要アクション｜MHNice 武器操作`,
    weaponDesc: (w, s) =>
      `モンスターハンターNow ${w}（${s}）の操作方法、主要アクション解説と実戦のコツ。入力アニメーションと公式動画への入口付き。`,
    skillTitle: (n) => `${n}のスキル効果とレベル｜MHNice スキル一覧`,
    skillDesc: (n, max) => `モンスターハンターNow スキル「${n}」Lv1〜${max}の各レベル効果一覧。装備シミュレーターと漂流石への入口付き。`,
    driftTitle: (n) => `${n}で付与できるスキルと確率｜MHNice 漂流石`,
    driftDesc: (n) => `モンスターハンターNow ${n}で付与できるスキルと確率一覧。漂流石の期待値計算への入口付き。`,
    weakness: "弱点属性", element: "モンスターの属性", habitat: "生息地", species: "種族",
    parts: "破壊可能部位", items: "入手素材", rarity: "RARE", intro: "紹介", tips: "狩猟のコツ",
    severOnly: "切断のみ", noParts: "破壊可能部位なし", none: "なし",
    actions: "主要アクション", combatTips: "実戦のコツ", baseStyle: "スタイルなし",
    styleLabel: (i, n) => `スタイル${i === 0 ? "①" : "②"}・${n}`,
    maxLevel: "最大レベル", category: "分類", level: "レベル", effect: "効果",
    driftSkills: "付与できるスキル", probability: "確率", unknownProb: "確率未公開",
    unknownNote: "全スキルと確率は未公開のため、公式の注目スキルのみ掲載しています。",
    points: "錬成ポイント",
    ctaMonster: "MHNiceモンスター図鑑で開く", ctaWeapon: "MHNice武器操作で開く",
    ctaSkill: "MHNiceスキル一覧で開く", ctaDrift: "MHNice漂流石で開く",
    relatedMonsters: "他のモンスター", relatedWeapons: "他の武器操作",
    relatedSkills: "同分類のスキル", relatedDrift: "他の漂流石",
    backMonsters: "モンスター図鑑一覧", backWeapons: "武器操作一覧",
    backSkills: "スキル一覧", backDrift: "漂流石一覧", home: "MHNiceトップ・みんなの装備",
  },
};

const CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#14181f;color:#e8e2d4;font-family:-apple-system,"Hiragino Sans","Noto Sans TC","Noto Sans JP",sans-serif;line-height:1.65}
main{max-width:760px;margin:0 auto;padding:20px 16px 48px}
a{color:#d8b45a;text-decoration:none}a:hover{text-decoration:underline}
h1{font-size:1.55rem;line-height:1.35;margin:.4em 0 .6em;color:#f3ead2}
h2{font-size:1.12rem;margin:1.5em 0 .5em;color:#d8b45a;border-bottom:1px solid #3a3f4a;padding-bottom:.3em}
h3{font-size:1rem;margin:1.1em 0 .3em;color:#f3ead2}
.brand{font-weight:700;letter-spacing:.04em;color:#d8b45a}
.cover{width:100%;max-height:320px;object-fit:cover;border-radius:10px;border:1px solid #3a3f4a}
dl{display:grid;grid-template-columns:7.5em 1fr;gap:.35em .8em;margin:1em 0}
dt{color:#a89f88}dd{margin:0}
table{border-collapse:collapse;width:100%;margin:.6em 0}
th,td{border:1px solid #3a3f4a;padding:.4em .6em;text-align:left;vertical-align:top}
th{background:#1d222c;color:#d8b45a}
ul{padding-left:1.3em}
.chips{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.45em}
.chips li{border:1px solid #3a3f4a;border-radius:999px;padding:.15em .7em;background:#1d222c}
.cta{display:inline-block;margin:1.2em 0 .4em;background:#d8b45a;color:#1a1d24;font-weight:700;padding:.65em 1.2em;border-radius:8px}
.cta:hover{text-decoration:none;filter:brightness(1.08)}
nav.related{margin-top:2em;border-top:1px solid #3a3f4a;padding-top:1em}
nav.related ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.4em 1.1em}
footer{margin-top:2.5em;color:#a89f88;font-size:.9rem}
`.trim();

function pageHtml({ locale, path, alternates, title, description, image, body }) {
  const canonical = `${SITE_ORIGIN}/${path}`;
  const altLinks = LOCALES.map(
    (l) => `<link rel="alternate" hreflang="${HTML_LANG[l]}" href="${SITE_ORIGIN}/${alternates[l]}" />`,
  ).join("\n");
  return `<!doctype html>
<html lang="${HTML_LANG[locale]}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${canonical}" />
${altLinks}
<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}/${alternates.zh}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="MHNice" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${canonical}" />
<meta property="og:image" content="${esc(image || OG_IMAGE)}" />
<meta property="og:locale" content="${locale === "zh" ? "zh_TW" : locale === "ja" ? "ja_JP" : "en_US"}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${esc(image || OG_IMAGE)}" />
<link rel="icon" href="/icons/icon-192.png" />
<style>${CSS}</style>
</head>
<body>
<main>
<p><a class="brand" href="/${localePrefix(locale)}${locale === "zh" ? "" : `?lang=${locale}`}">MHNice</a></p>
${body}
<footer><a href="/${locale === "zh" ? "" : `?lang=${locale}`}">${esc(COPY[locale].home)}</a></footer>
</main>
</body>
</html>
`;
}

const chips = (items) =>
  items.length ? `<ul class="chips">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";

const relatedNav = (heading, links) =>
  `<nav class="related"><h2>${esc(heading)}</h2><ul>${links
    .map(([href, label]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`)
    .join("")}</ul></nav>`;

/** Style names live in src/lib/styles.ts; parse them to avoid a second copy. */
export function parseWeaponStyles(stylesTs) {
  const styles = {};
  const blockRe = /^([A-Z_]+):\s*\[\n((?:\{[^\n]+\},?\n?)+)\],?/gm;
  for (const block of stylesTs.matchAll(blockRe)) {
    styles[block[1]] = [...block[2].matchAll(
      /\{\s*id:\s*"([^"]+)",\s*name:\s*"([^"]+)",\s*nameEn:\s*"([^"]+)",\s*nameJa:\s*"([^"]+)"\s*\}/g,
    )].map((m) => ({ id: m[1], zh: m[2], en: m[3], ja: m[4] }));
  }
  return styles;
}

/** 0.0315 -> "3.15%" (mirrors src/lib/drift.ts formatPercent). */
export function formatPercent(probability) {
  if (probability <= 0) return "0%";
  if (probability >= 0.99995) return "100%";
  const value = probability * 100;
  const text = value >= 10 ? value.toFixed(1) : value.toFixed(2);
  return `${text.replace(/\.?0+$/, "")}%`;
}

/**
 * Generate all landing pages + sitemap into outDir.
 * Returns { pages: number, urls: string[] } (urls are canonical paths).
 */
export function generateLandingPages({ dataDir, stylesPath, outDir }) {
  const game = JSON.parse(readFileSync(join(dataDir, "game.json"), "utf8"));
  const overlays = {
    en: JSON.parse(readFileSync(join(dataDir, "locale-en.json"), "utf8")),
    ja: JSON.parse(readFileSync(join(dataDir, "locale-ja.json"), "utf8")),
  };
  const guide = JSON.parse(readFileSync(join(dataDir, "weapon-guide.json"), "utf8"));
  const weaponStyles = parseWeaponStyles(readFileSync(stylesPath, "utf8"));

  const pages = []; // { path, alternates, html }
  const add = (paths, build) => {
    for (const locale of LOCALES) {
      pages.push({ path: paths[locale], alternates: paths, html: build(locale, paths) });
    }
  };
  const pathsFor = (suffix) =>
    Object.fromEntries(LOCALES.map((l) => [l, `${localePrefix(l)}${suffix}`]));

  const elementName = (locale, code) =>
    locale === "zh"
      ? game.elements[code]?.name ?? code
      : overlays[locale].elements?.[code]?.name ?? game.elements[code]?.name ?? code;
  const skillName = (locale, skill) =>
    locale === "zh" ? skill.name : overlays[locale].skills?.[skill.id]?.name ?? skill.name;
  const skillById = new Map(game.skills.map((s) => [s.id, s]));

  // --- Monsters ---
  const monsters = [...game.monsters].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  monsters.forEach((monster, index) => {
    const paths = pathsFor(`monsters/${monster.id}/`);
    add(paths, (locale) => {
      const c = COPY[locale];
      const ov = locale === "zh" ? null : overlays[locale].monsters?.[monster.id];
      const name = ov?.name ?? monster.name;
      const weak = monster.weakness.map((code) => elementName(locale, code));
      const habitat = ov?.habitat ?? monster.habitat;
      const parts = ov?.parts ?? monster.parts;
      const itemNames = ov?.items ?? monster.items.map((i) => i.name);
      const neighbors = [monsters[index - 1], monsters[index + 1], monsters[index + 2]]
        .filter(Boolean)
        .map((m) => [
          `/${localePrefix(locale)}monsters/${m.id}/`,
          (locale === "zh" ? null : overlays[locale].monsters?.[m.id])?.name ?? m.name,
        ]);
      const body = `
<h1>${esc(name)}</h1>
${monster.cover ? `<img class="cover" src="${esc(monster.cover)}" alt="${esc(name)}" />` : ""}
<dl>
<dt>${esc(c.weakness)}</dt><dd>${esc(weak.join("、") || c.none)}</dd>
<dt>${esc(c.element)}</dt><dd>${esc(monster.element.map((code) => elementName(locale, code)).join("、") || c.none)}</dd>
<dt>${esc(c.habitat)}</dt><dd>${esc(habitat.join("、") || "—")}</dd>
<dt>${esc(c.species)}</dt><dd>${esc(ov?.species ?? monster.species)}・${esc(ov?.size ?? monster.size)}</dd>
</dl>
<a class="cta" href="/?view=monsters&monster=${encodeURIComponent(monster.id)}${langParam(locale)}">${esc(c.ctaMonster)}</a>
<h2>${esc(c.parts)}</h2>
${parts.length ? chips(parts.map((p) => (p.break === "SEVER_ONLY" ? `${p.name}（${c.severOnly}）` : p.name))) : `<p>${esc(c.noParts)}</p>`}
<h2>${esc(c.items)}</h2>
<table><thead><tr><th>${esc(c.rarity)}</th><th>${esc(c.items)}</th></tr></thead><tbody>
${monster.items.map((item, i) => `<tr><td>${esc(c.rarity)}${item.rarity}</td><td>${esc(itemNames[i] ?? item.name)}</td></tr>`).join("\n")}
</tbody></table>
${(ov?.description ?? monster.description) ? `<h2>${esc(c.intro)}</h2><p>${esc(ov?.description ?? monster.description)}</p>` : ""}
${(ov?.tips ?? monster.tips) ? `<h2>${esc(c.tips)}</h2><p>${esc(ov?.tips ?? monster.tips)}</p>` : ""}
${relatedNav(c.relatedMonsters, [[`/?view=monsters${langParam(locale)}`, c.backMonsters], ...neighbors])}`;
      return pageHtml({
        locale, path: paths[locale], alternates: paths,
        title: c.monsterTitle(name),
        description: c.monsterDesc(name, weak.join("、") || c.none, habitat.join("、") || "—"),
        image: monster.cover, body,
      });
    });
  });

  // --- Weapon guide (type x base/style1/style2) ---
  const segments = ["base", "style1", "style2"];
  for (const type of game.weaponTypes) {
    const slug = weaponSlug(type.id);
    segments.forEach((segment, segIndex) => {
      const paths = pathsFor(`weapons/${slug}/${segment}/`);
      add(paths, (locale) => {
        const c = COPY[locale];
        const weaponName =
          locale === "zh" ? type.name : overlays[locale].weaponTypes?.[type.id] ?? type.name;
        const style = segIndex === 0 ? null : weaponStyles[type.id]?.[segIndex - 1];
        const styleName = style ? c.styleLabel(segIndex - 1, style[locale]) : c.baseStyle;
        const section = guide[type.id]?.[locale]?.[segment] ?? { intro: "", actions: [], tips: [] };
        const actions = (section.actions ?? []).filter((a) => a.name);
        const summary = (desc) =>
          String(desc ?? "")
            .split("\n")
            .filter((line) => line.trim() && !line.trim().startsWith("|"))
            .slice(0, 2)
            .join(" ");
        const siblings = segments
          .filter((s) => s !== segment)
          .map((s) => {
            const i = segments.indexOf(s);
            const st = i === 0 ? null : weaponStyles[type.id]?.[i - 1];
            return [
              `/${localePrefix(locale)}weapons/${slug}/${s}/`,
              `${weaponName}・${st ? c.styleLabel(i - 1, st[locale]) : c.baseStyle}`,
            ];
          });
        const others = game.weaponTypes
          .filter((t) => t.id !== type.id)
          .slice(0, 4)
          .map((t) => [
            `/${localePrefix(locale)}weapons/${weaponSlug(t.id)}/base/`,
            locale === "zh" ? t.name : overlays[locale].weaponTypes?.[t.id] ?? t.name,
          ]);
        const ctaParams = `?view=weapon-guide&weapon=${type.id}${segment === "base" ? "" : `&style=${segment}`}${langParam(locale)}`;
        const body = `
<h1>${esc(weaponName)}・${esc(styleName)}</h1>
${section.intro ? `<p>${esc(section.intro)}</p>` : ""}
<a class="cta" href="/${ctaParams}">${esc(c.ctaWeapon)}</a>
<h2>${esc(c.actions)}</h2>
${actions.map((a) => `<h3>${esc(a.name)}</h3>${a.desc ? `<p>${esc(summary(a.desc))}</p>` : ""}`).join("\n")}
${section.tips?.length ? `<h2>${esc(c.combatTips)}</h2><ul>${section.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
${relatedNav(c.relatedWeapons, [[`/?view=weapon-guide${langParam(locale)}`, c.backWeapons], ...siblings, ...others])}`;
        return pageHtml({
          locale, path: paths[locale], alternates: paths,
          title: c.weaponTitle(weaponName, styleName),
          description: c.weaponDesc(weaponName, styleName),
          body,
        });
      });
    });
  }

  // --- Skills ---
  for (const skill of game.skills) {
    const paths = pathsFor(`skills/${skill.id.toLowerCase()}/`);
    add(paths, (locale) => {
      const c = COPY[locale];
      const ov = locale === "zh" ? null : overlays[locale].skills?.[skill.id];
      const name = ov?.name ?? skill.name; // en overlay misses 2 skills: zh fallback, no invented translation
      const category =
        locale === "zh"
          ? game.skillCategories.find((cat) => cat.id === skill.category)?.name ?? skill.category
          : overlays[locale].skillCategories?.[skill.category] ??
            game.skillCategories.find((cat) => cat.id === skill.category)?.name ??
            skill.category;
      const related = game.skills
        .filter((s) => s.category === skill.category && s.id !== skill.id)
        .slice(0, 6)
        .map((s) => [`/${localePrefix(locale)}skills/${s.id.toLowerCase()}/`, skillName(locale, s)]);
      const body = `
<h1>${esc(name)}</h1>
<dl>
<dt>${esc(c.category)}</dt><dd>${esc(category)}</dd>
<dt>${esc(c.maxLevel)}</dt><dd>Lv${skill.max}</dd>
</dl>
<a class="cta" href="/?view=skills&skill=${encodeURIComponent(skill.id)}${langParam(locale)}">${esc(c.ctaSkill)}</a>
<table><thead><tr><th>${esc(c.level)}</th><th>${esc(c.effect)}</th></tr></thead><tbody>
${skill.levels.map((lv) => `<tr><td>Lv${lv.lv}</td><td>${esc(ov?.levels?.[String(lv.lv)] ?? lv.desc)}</td></tr>`).join("\n")}
</tbody></table>
${relatedNav(c.relatedSkills, [[`/?view=skills${langParam(locale)}`, c.backSkills], ...related])}`;
      return pageHtml({
        locale, path: paths[locale], alternates: paths,
        title: c.skillTitle(name),
        description: c.skillDesc(name, skill.max),
        body,
      });
    });
  }

  // --- Driftstones ---
  game.driftstones.forEach((stone, index) => {
    const paths = pathsFor(`driftstones/${stone.id}/`);
    add(paths, (locale) => {
      const c = COPY[locale];
      const name =
        locale === "zh" ? stone.name : overlays[locale].driftstones?.[stone.id] ?? stone.name;
      const total = stone.skills.reduce((sum, [, , w]) => sum + w, 0);
      const rows = stone.skills.map(([skillId, lv, weight]) => {
        const skill = skillById.get(skillId);
        const label = skill ? `${skillName(locale, skill)} Lv${lv}` : `${skillId} Lv${lv}`;
        const prob = stone.weightUnknown || !total ? c.unknownProb : formatPercent(weight / total);
        const href = skill ? `/${localePrefix(locale)}skills/${skill.id.toLowerCase()}/` : null;
        return `<tr><td>${href ? `<a href="${href}">${esc(label)}</a>` : esc(label)}</td><td>${esc(prob)}</td></tr>`;
      });
      const neighbors = [game.driftstones[index - 1], game.driftstones[index + 1]]
        .filter(Boolean)
        .map((s) => [
          `/${localePrefix(locale)}driftstones/${s.id}/`,
          locale === "zh" ? s.name : overlays[locale].driftstones?.[s.id] ?? s.name,
        ]);
      const body = `
<h1>${esc(name)}</h1>
${stone.image ? `<p><img src="${esc(stone.image)}" alt="${esc(name)}" width="96" height="96" /></p>` : ""}
<dl><dt>${esc(c.points)}</dt><dd>${stone.points}</dd></dl>
<a class="cta" href="/?view=driftstones&stone=${encodeURIComponent(stone.id)}${langParam(locale)}">${esc(c.ctaDrift)}</a>
<h2>${esc(c.driftSkills)}</h2>
${stone.weightUnknown ? `<p>${esc(c.unknownNote)}</p>` : ""}
<table><thead><tr><th>${esc(c.driftSkills)}</th><th>${esc(c.probability)}</th></tr></thead><tbody>
${rows.join("\n")}
</tbody></table>
${relatedNav(c.relatedDrift, [[`/?view=driftstones${langParam(locale)}`, c.backDrift], ...neighbors])}`;
      return pageHtml({
        locale, path: paths[locale], alternates: paths,
        title: c.driftTitle(name),
        description: c.driftDesc(name),
        image: stone.image, body,
      });
    });
  });

  for (const page of pages) {
    const file = join(outDir, page.path, "index.html");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, page.html);
  }

  // Sitemap: 7 tabs x 3 locales (existing routes) + every landing page.
  const tabSlugs = [null, "builder", "monsters", "weapon-guide", "skills", "driftstones", "about"];
  const tabUrls = [];
  for (const slug of tabSlugs) {
    const alternates = Object.fromEntries(
      LOCALES.map((l) => {
        const params = new URLSearchParams();
        if (slug) params.set("view", slug);
        if (l !== "zh") params.set("lang", l);
        const q = params.toString();
        return [l, q ? `?${q}` : ""];
      }),
    );
    for (const locale of LOCALES) tabUrls.push({ path: alternates[locale], alternates });
  }
  const lastmod = new Date().toISOString().slice(0, 10);
  const urlEntry = ({ path, alternates }) => `  <url>
    <loc>${esc(`${SITE_ORIGIN}/${path}`)}</loc>
${LOCALES.map((l) => `    <xhtml:link rel="alternate" hreflang="${HTML_LANG[l]}" href="${esc(`${SITE_ORIGIN}/${alternates[l]}`)}" />`).join("\n")}
    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(`${SITE_ORIGIN}/${alternates.zh}`)}" />
    <lastmod>${lastmod}</lastmod>
  </url>`;
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...tabUrls, ...pages].map(urlEntry).join("\n")}
</urlset>
`;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "sitemap.xml"), sitemap);

  return {
    pages: pages.length,
    urls: [...tabUrls, ...pages].map((u) => `${SITE_ORIGIN}/${u.path}`),
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const result = generateLandingPages({
    dataDir: join(root, "public/data"),
    stylesPath: join(root, "src/lib/styles.ts"),
    outDir: join(root, "dist"),
  });
  console.log(`prerender: ${result.pages} landing pages, sitemap ${result.urls.length} URLs`);
}
