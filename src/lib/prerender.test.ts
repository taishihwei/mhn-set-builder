import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs build script without types
import { generateLandingPages, parseWeaponStyles, weaponSlug } from "../../scripts/prerender.mjs";

const root = join(__dirname, "../..");
let outDir: string;
let result: { pages: number; urls: string[] };

beforeAll(() => {
  outDir = mkdtempSync(join(tmpdir(), "mhnice-prerender-"));
  result = generateLandingPages({
    dataDir: join(root, "public/data"),
    stylesPath: join(root, "src/lib/styles.ts"),
    outDir,
  });
});

describe("prerender landing pages", () => {
  it("generates monsters/weapons/skills/driftstones x3 locales", () => {
    // 73 monsters + 14 weapons x3 segments + 156 skills + 63 driftstones, x3 locales
    expect(result.pages).toBe((73 + 14 * 3 + 156 + 63) * 3);
    expect(result.urls).toHaveLength(result.pages + 21);
  });

  it("writes sitemap with tab + landing URLs", () => {
    const sitemap = readFileSync(join(outDir, "sitemap.xml"), "utf8");
    expect(sitemap.match(/<loc>/g)).toHaveLength(result.pages + 21);
    expect(sitemap).toContain("<loc>https://mhnice.pages.dev/monsters/violetmizutsune/</loc>");
    expect(sitemap).toContain("<loc>https://mhnice.pages.dev/ja/weapons/insect-glaive/style2/</loc>");
  });

  it("monster page carries title/canonical/hreflang/CTA", () => {
    const html = readFileSync(join(outDir, "monsters/violetmizutsune/index.html"), "utf8");
    expect(html).toContain('<html lang="zh-Hant">');
    expect(html).toContain("焰狐龍弱點・可破壞部位・素材｜MHNice 魔物圖鑑");
    expect(html).toContain('<link rel="canonical" href="https://mhnice.pages.dev/monsters/violetmizutsune/" />');
    expect(html).toContain('hreflang="ja" href="https://mhnice.pages.dev/ja/monsters/violetmizutsune/"');
    expect(html).toContain('hreflang="x-default"');
    expect(html).toContain("/?view=monsters&monster=violetmizutsune");
    expect(html).toContain("冰屬性");
  });

  it("weapon page deep-links with weapon/style params", () => {
    const html = readFileSync(join(outDir, "ja/weapons/insect-glaive/style2/index.html"), "utf8");
    expect(html).toContain("覚蟲撃");
    expect(html).toContain("/?view=weapon-guide&weapon=INSECT_GLAIVE&style=style2&lang=ja");
  });

  it("skill page falls back to zh when en overlay is missing", () => {
    const html = readFileSync(join(outDir, "en/skills/egg_boost/index.html"), "utf8");
    expect(html).toContain("彩蛋爆發");
    expect(existsSync(join(outDir, "skills/attack_boost/index.html"))).toBe(true);
  });

  it("skill page CTA deep-links with the skill param, back link stays a tab link", () => {
    const zh = readFileSync(join(outDir, "skills/attack_boost/index.html"), "utf8");
    expect(zh).toContain('class="cta" href="/?view=skills&skill=ATTACK_BOOST"');
    expect(zh).toContain('<a href="/?view=skills">技能一覽列表</a>');
    const ja = readFileSync(join(outDir, "ja/skills/attack_boost/index.html"), "utf8");
    expect(ja).toContain('class="cta" href="/?view=skills&skill=ATTACK_BOOST&lang=ja"');
    expect(ja).toContain('<a href="/?view=skills&amp;lang=ja">スキル一覧</a>');
  });

  it("mysterious driftstone states undisclosed probability", () => {
    const html = readFileSync(join(outDir, "driftstones/MYSTERIOUS_X/index.html"), "utf8");
    expect(html).toContain("機率未公開");
    expect(html).toContain("重盾擊");
  });

  it("driftstone page CTA deep-links with the stone param, back link stays a tab link", () => {
    const zh = readFileSync(join(outDir, "driftstones/MYSTERIOUS_X/index.html"), "utf8");
    expect(zh).toContain('class="cta" href="/?view=driftstones&stone=MYSTERIOUS_X"');
    expect(zh).toContain('<a href="/?view=driftstones">漂流石列表</a>');
    const en = readFileSync(join(outDir, "en/driftstones/MYSTERIOUS_X/index.html"), "utf8");
    expect(en).toContain('class="cta" href="/?view=driftstones&stone=MYSTERIOUS_X&lang=en"');
    expect(en).toContain('<a href="/?view=driftstones&amp;lang=en">All Driftstones</a>');
  });

  it("every internal link resolves to a generated page, the SPA root, or a public asset", () => {
    // public/icons/* are decoded from base64 by scripts/generate-icons.mjs at
    // build time and are not in the repo, so they do not exist when tests run
    // before the build (as in CI). Treat the script's icon names as assets.
    const iconScript = readFileSync(join(root, "scripts/generate-icons.mjs"), "utf8");
    const generatedIcons = new Set(
      [...iconScript.matchAll(/"([\w-]+\.png)":/g)].map((m) => `/icons/${m[1]}`),
    );
    const broken: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (entry.name === "index.html") {
          const html = readFileSync(path, "utf8");
          for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
            const target = match[1].split("?")[0].split("#")[0];
            if (target === "/") continue;
            const generated = join(outDir, target, "index.html");
            const asset = join(root, "public", target);
            if (!existsSync(generated) && !existsSync(asset) && !generatedIcons.has(target))
              broken.push(`${path}: ${match[1]}`);
          }
        }
      }
    };
    walk(outDir);
    expect(broken).toEqual([]);
  });

  it("parses all weapon styles and slugs", () => {
    const styles = parseWeaponStyles(readFileSync(join(root, "src/lib/styles.ts"), "utf8"));
    expect(Object.keys(styles)).toHaveLength(14);
    expect(styles.INSECT_GLAIVE[1].ja).toBe("覚蟲撃");
    expect(weaponSlug("INSECT_GLAIVE")).toBe("insect-glaive");
  });
});
