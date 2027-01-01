import { apiBase } from "./community";
import type { Locale } from "./i18n";
import type { View } from "./view";

export type AnalyticsEvent =
  | "tab_view"
  | "apply_community_build"
  | "publish_build"
  | "like_build";

export type AnalyticsSource =
  | "direct"
  | "facebook"
  | "bahamut"
  | "threads"
  | "youtube"
  | "google"
  | "bing"
  | "github"
  | "other";

const PRODUCTION_HOSTS = new Set(["mhnice.pages.dev", "taishihwei.github.io"]);

function bucketSource(value: string): AnalyticsSource {
  const source = value.trim().toLowerCase();
  if (!source) return "direct";
  if (source.includes("facebook") || source === "fb") return "facebook";
  if (source.includes("bahamut") || source.includes("gamer.com.tw")) return "bahamut";
  if (source.includes("threads")) return "threads";
  if (source.includes("youtube") || source === "yt") return "youtube";
  if (source.includes("google")) return "google";
  if (source.includes("bing")) return "bing";
  if (source.includes("github")) return "github";
  return "other";
}

/**
 * Campaign source wins over the referrer. Only a coarse bucket leaves
 * the browser; the full referrer URL and query string are never sent.
 */
export function analyticsSource(search: string, referrer: string): AnalyticsSource {
  const campaign = new URLSearchParams(search).get("utm_source");
  if (campaign) return bucketSource(campaign);
  if (!referrer) return "direct";
  try {
    return bucketSource(new URL(referrer).hostname);
  } catch {
    return "other";
  }
}

export function shouldTrack(hostname: string, doNotTrack: string | null): boolean {
  return PRODUCTION_HOSTS.has(hostname) && doNotTrack !== "1" && doNotTrack !== "yes";
}

/**
 * Fire-and-forget aggregate event. Cloudflare Web Analytics remains the
 * source for visits/referrers/performance; this records product actions
 * that Web Analytics cannot see. No cookie or visitor identifier is used.
 */
export function trackEvent(event: AnalyticsEvent, view: View, locale: Locale) {
  try {
    if (!shouldTrack(window.location.hostname, window.navigator.doNotTrack)) return;
    const body = JSON.stringify({
      event,
      view,
      locale,
      source: analyticsSource(window.location.search, document.referrer),
    });
    void fetch(`${apiBase(window.location.hostname)}/api/events`, {
      method: "POST",
      // text/plain keeps this a simple CORS request from the mirror and
      // lets keepalive deliver it during navigation.
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body,
      keepalive: true,
    }).catch(() => {
      /* analytics must never affect the product */
    });
  } catch {
    /* analytics must never affect the product */
  }
}
