/**
 * Render every main view once with real data to catch runtime errors.
 * Run with: node scripts/run-smoke.mjs (bundles this file through esbuild).
 */
import { renderToString } from "react-dom/server";
import fs from "node:fs";
import Builder from "../src/components/Builder";
import ManualBuild from "../src/components/ManualBuild";
import MonsterGuide from "../src/components/MonsterGuide";
import SkillGuide from "../src/components/SkillGuide";
import DriftGuide from "../src/components/DriftGuide";
import CommunityBuilds from "../src/components/CommunityBuilds";
import AboutView from "../src/components/AboutView";
import SavedDrawer from "../src/components/SavedDrawer";
import StatsPanel from "../src/components/StatsPanel";
import SkillDetailSheet from "../src/components/SkillDetailSheet";
import { computeStats } from "../src/lib/game";
import Header from "../src/components/Header";
import { I18nProvider, translate } from "../src/lib/i18n";
import { applyLocale, type LocaleOverlay } from "../src/lib/localeData";
import type { Build, GameData } from "../src/types";

const data = JSON.parse(fs.readFileSync("public/data/game.json", "utf8")) as GameData;

const build: Build = {
  name: "測試配裝",
  weapon: { id: "GREATJAGRAS_SWORDSHIELD", grade: 10, level: 5 },
  armor: {
    HEAD: { id: "ORE_HEAD", grade: 10, level: 5, drifts: ["CRITICAL_EYE"] },
    CHEST: { id: "GREATJAGRAS_CHEST", grade: 10, level: 5, drifts: [] },
    ARMS: { id: "RATHALOS_ARMS", grade: 10, level: 5, drifts: ["ATTACK_BOOST"] },
    TORSO: null,
    LEGS: null,
  },
  target: "greatjagras",
};

const stats = computeStats(data, build);
const noop = () => undefined;

const views: Record<string, string> = {
  builder: renderToString(
    <Builder data={data} build={build} onChange={noop} notify={noop} />,
  ),
  manual: renderToString(<ManualBuild data={data} build={build} onChange={noop} notify={noop} />),
  stats: renderToString(
    <StatsPanel data={data} stats={stats} build={build} onName={noop} onSave={noop} onClear={noop} />,
  ),
  monsters: renderToString(<MonsterGuide data={data} />),
  skills: renderToString(<SkillGuide data={data} />),
  driftstones: renderToString(<DriftGuide data={data} />),
  // Community tab renders its loading state server-side; the API fetch
  // only runs in the browser effect, so no network is needed here.
  community: renderToString(
    <CommunityBuilds data={data} highlightId={null} onApply={noop} notify={noop} />,
  ),
  skillSheet: renderToString(
    <SkillDetailSheet
      total={{
        skill: data.skills.find((skill) => skill.id === "SPECIAL_BOOST")!,
        level: 3,
        driftLevel: 1,
        sources: [],
      }}
      onClose={noop}
    />,
  ),
  about: renderToString(<AboutView data={data} counts={data.meta.counts} />),
  saved: renderToString(
    <SavedDrawer
      data={data}
      builds={[{ ...build, savedId: "1", updatedAt: Date.now() }]}
      onClose={noop}
      onLoad={noop}
      onDelete={noop}
    />,
  ),
};

let failed = false;
for (const [name, html] of Object.entries(views)) {
  const ok = html.length > 200;
  if (!ok) failed = true;
  console.log(`${ok ? "ok" : "FAIL"} ${name}: ${html.length} chars`);
}

console.log("stats:", {
  defense: stats.defense,
  attack: stats.attack,
  element: stats.element,
  elementAttack: stats.elementAttack,
  critical: stats.critical,
  skills: stats.skills.length,
  sp: stats.sp,
});

// spot-check a few values against the official data
const assert = (condition: boolean, label: string) => {
  console.log(`${condition ? "ok" : "FAIL"} ${label}`);
  if (!condition) failed = true;
};
assert(html0Includes(views.manual, "手動配裝"), "manual build rendered");
assert(html0Includes(views.skillSheet, "SP技能威力提升"), "skill sheet title rendered");
assert(html0Includes(views.skillSheet, "目前 3/5"), "skill sheet current level rendered");
assert(html0Includes(views.skillSheet, "裝備 Lv2 ＋ 漂流石 Lv1"), "skill sheet source split rendered");
assert(html0Includes(views.skillSheet, "傷害增加60%"), "skill sheet Lv5 description rendered");

// English locale: overlay data + dictionary through the provider.
const overlay = JSON.parse(
  fs.readFileSync("public/data/locale-en.json", "utf8"),
) as LocaleOverlay;
const enData = applyLocale(data, overlay);
const enI18n = {
  locale: "en" as const,
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate("en", key, vars),
  setLocale: noop,
};
const enViews: Record<string, string> = {
  header: renderToString(
    <I18nProvider value={enI18n}>
      <Header view="builder" onChange={noop} />
    </I18nProvider>,
  ),
  builder: renderToString(
    <I18nProvider value={enI18n}>
      <Builder data={enData} build={build} onChange={noop} notify={noop} />
    </I18nProvider>,
  ),
  monsters: renderToString(
    <I18nProvider value={enI18n}>
      <MonsterGuide data={enData} />
    </I18nProvider>,
  ),
  driftstones: renderToString(
    <I18nProvider value={enI18n}>
      <DriftGuide data={enData} />
    </I18nProvider>,
  ),
  about: renderToString(
    <I18nProvider value={enI18n}>
      <AboutView data={enData} counts={enData.meta.counts} />
    </I18nProvider>,
  ),
};
for (const [name, html] of Object.entries(enViews)) {
  const ok = html.length > 200;
  if (!ok) failed = true;
  console.log(`${ok ? "ok" : "FAIL"} en-${name}: ${html.length} chars`);
}
assert(html0Includes(enViews.header, "Driftstones"), "en nav rendered");
assert(html0Includes(enViews.header, "English"), "en language switcher rendered");
assert(html0Includes(enViews.builder, "Skill Search"), "en builder rendered");
assert(html0Includes(enViews.monsters, "Great Jagras"), "en monster names rendered");
assert(html0Includes(enViews.driftstones, "Expected-value calculator"), "en drift guide rendered");
assert(html0Includes(enViews.driftstones, "Fighting Spirit Driftgem"), "en pure stone rendered");

// Japanese locale: overlay data + dictionary through the provider.
const overlayJa = JSON.parse(
  fs.readFileSync("public/data/locale-ja.json", "utf8"),
) as LocaleOverlay;
const jaData = applyLocale(data, overlayJa);
const jaI18n = {
  locale: "ja" as const,
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate("ja", key, vars),
  setLocale: noop,
};
const jaViews: Record<string, string> = {
  header: renderToString(
    <I18nProvider value={jaI18n}>
      <Header view="builder" onChange={noop} />
    </I18nProvider>,
  ),
  builder: renderToString(
    <I18nProvider value={jaI18n}>
      <Builder data={jaData} build={build} onChange={noop} notify={noop} />
    </I18nProvider>,
  ),
  monsters: renderToString(
    <I18nProvider value={jaI18n}>
      <MonsterGuide data={jaData} />
    </I18nProvider>,
  ),
  driftstones: renderToString(
    <I18nProvider value={jaI18n}>
      <DriftGuide data={jaData} />
    </I18nProvider>,
  ),
  about: renderToString(
    <I18nProvider value={jaI18n}>
      <AboutView data={jaData} counts={jaData.meta.counts} />
    </I18nProvider>,
  ),
};
for (const [name, html] of Object.entries(jaViews)) {
  const ok = html.length > 200;
  if (!ok) failed = true;
  console.log(`${ok ? "ok" : "FAIL"} ja-${name}: ${html.length} chars`);
}
assert(html0Includes(jaViews.header, "漂流石"), "ja nav rendered");
assert(html0Includes(jaViews.header, "日本語"), "ja language switcher rendered");
assert(html0Includes(jaViews.builder, "スキル検索"), "ja builder rendered");
assert(html0Includes(jaViews.monsters, "ドスジャグラス"), "ja monster names rendered");
assert(html0Includes(jaViews.driftstones, "期待値計算"), "ja drift guide rendered");
assert(html0Includes(jaViews.driftstones, "漂流純石【闘気活性】"), "ja pure stone rendered");

assert(html0Includes(views.community, "社群配裝"), "community builds rendered");
assert(html0Includes(views.driftstones, "期望值計算"), "drift guide rendered");
assert(html0Includes(views.driftstones, "漂流純石【鬥氣活性】"), "drift guide shows pure stone");
assert(stats.skills.some((skill) => skill.skill.id === "CRITICAL_EYE"), "drift skill counted");
assert(stats.skills.some((skill) => skill.skill.id === "ATTACK_BOOST"), "armor skill counted");

function html0Includes(html: string, text: string) {
  return html.includes(text);
}

if (failed) process.exit(1);
