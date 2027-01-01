import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalUrl, parseViewParam, SEO_COPY, viewHref } from "./seo";
import { VIEWS } from "./view";

describe("SEO routes", () => {
  it("parses stable tab deep links and rejects unknown views", () => {
    expect(parseViewParam("?view=builder")).toBe("builder");
    expect(parseViewParam("?view=weapon-guide&lang=ja")).toBe("weapons");
    expect(parseViewParam("?view=builds")).toBe("community");
    expect(parseViewParam("?view=unknown")).toBeNull();
    expect(parseViewParam("")).toBeNull();
  });

  it("keeps community at the root and localizes other canonical URLs", () => {
    expect(canonicalUrl("community", "zh")).toBe("https://mhnice.pages.dev/");
    expect(canonicalUrl("community", "en")).toBe("https://mhnice.pages.dev/?lang=en");
    expect(canonicalUrl("monsters", "ja")).toBe(
      "https://mhnice.pages.dev/?view=monsters&lang=ja",
    );
    expect(viewHref("driftstones", "zh")).toBe("./?view=driftstones");
  });

  it("has title and description copy for every locale and tab", () => {
    for (const locale of ["zh", "en", "ja"] as const) {
      for (const view of VIEWS) {
        expect(SEO_COPY[locale][view].title).toContain("MHNice");
        expect(SEO_COPY[locale][view].description.length).toBeGreaterThan(40);
      }
    }
  });

  it("ships robots, sitemap and social metadata for all canonical routes", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    const index = readFileSync("index.html", "utf8");

    expect(robots).toContain("Disallow: /api/");
    expect(robots).toContain("Sitemap: https://mhnice.pages.dev/sitemap.xml");
    for (const locale of ["zh", "en", "ja"] as const) {
      for (const view of VIEWS) {
        const url = canonicalUrl(view, locale).replace(/&/g, "&amp;");
        expect(sitemap).toContain(`<loc>${url}</loc>`);
      }
    }
    expect(index).toContain('<link rel="canonical" href="https://mhnice.pages.dev/" />');
    expect(index).toContain('property="og:image"');
    expect(index).toContain('name="twitter:card"');
    expect(index).toContain('"@type": "WebApplication"');
  });
});
