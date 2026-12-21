import type { CSSProperties } from "react";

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
