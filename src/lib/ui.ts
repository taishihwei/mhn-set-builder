import type { CSSProperties } from "react";
import type { Monster } from "../types";

/** Element colours are passed to CSS through a custom property. */
export function elementStyle(color: string): CSSProperties {
  return { "--element-color": color } as CSSProperties;
}

/** Google-hosted art can be resized on the fly, which keeps the list views light. */
export function thumb(url: string, width = 160): string {
  if (!url) return "";
  // Event gear ships placeholder art as a site-relative asset path.
  if (!/^https?:\/\//.test(url)) return `${import.meta.env.BASE_URL}${url.replace(/^\//, "")}`;
  if (url.includes("lh3.googleusercontent.com") && !url.includes("=")) {
    return `${url}=w${width}`;
  }
  return url;
}

/** Official weapon-category artwork captured from monsterhunternow.com. */
export function weaponTypeIcon(type: string): string {
  return `${import.meta.env.BASE_URL}assets/weapon-types/${type.toLowerCase()}.svg`;
}

/** Official element artwork captured from monsterhunternow.com. */
export function elementIcon(type: string): string {
  return `${import.meta.env.BASE_URL}assets/elements/${type.toLowerCase()}.png`;
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const [year, month, day] = iso.split("-");
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

export function weightPercent(weight: number, total: number): string {
  if (!total) return "—";
  const percent = (weight / total) * 100;
  return percent >= 10 ? `${percent.toFixed(0)}%` : `${percent.toFixed(1)}%`;
}

/** Monster behind an equipment series id ("SERIES_RATHALOS" -> rathalos), if any. */
export function monsterForSeries(monsters: Map<string, Monster>, series: string): Monster | null {
  const monsterId = series.replace(/^SERIES_/, "").toLowerCase();
  return monsters.get(monsterId) ?? null;
}

/** Searchable monster name/aliases for an equipment series (empty for event/non-monster series). */
export function monsterSearchText(monsters: Map<string, Monster>, series: string): string {
  const monster = monsterForSeries(monsters, series);
  return monster ? `${monster.name} ${monster.aliases ?? ""}`.toLowerCase() : "";
}

/** Monster icon for an equipment series, falling back to the equipment image. */
export function seriesIcon(monsters: Map<string, Monster>, series: string, fallback: string): string {
  return monsterForSeries(monsters, series)?.icon ?? fallback;
}

/**
 * Release order for picker lists: by chronological series sequence,
 * earliest first. Items without an order (older data) go last; ties keep
 * their existing data order (Array.prototype.sort is stable).
 */
export function compareReleaseOrder(
  a: { seriesOrder?: number },
  b: { seriesOrder?: number },
): number {
  return (a.seriesOrder ?? Number.POSITIVE_INFINITY) - (b.seriesOrder ?? Number.POSITIVE_INFINITY);
}
