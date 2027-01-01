/**
 * Privacy-light aggregate analytics validation.
 *
 * The public endpoint accepts only a small allowlist of events and
 * dimensions. Counts are stored by Taiwan calendar day; no IP address,
 * user agent, cookie, account or free-form text is stored.
 */

export const ANALYTICS_EVENTS = [
  "tab_view",
  "apply_community_build",
  "publish_build",
  "like_build",
];

export const ANALYTICS_VIEWS = [
  "community",
  "builder",
  "monsters",
  "weapons",
  "skills",
  "driftstones",
  "about",
];

export const ANALYTICS_LOCALES = ["zh", "en", "ja"];

export const ANALYTICS_SOURCES = [
  "direct",
  "facebook",
  "bahamut",
  "threads",
  "youtube",
  "google",
  "bing",
  "github",
  "other",
];

/** Collapse campaign/referrer labels into a fixed set of source buckets. */
export function normalizeAnalyticsSource(value) {
  if (typeof value !== "string") return "direct";
  const source = value.trim().toLowerCase().slice(0, 80);
  if (!source || source === "direct" || source === "(direct)") return "direct";
  if (ANALYTICS_SOURCES.includes(source)) return source;
  if (source.includes("facebook") || source === "fb" || source.includes("fbclid")) return "facebook";
  if (source.includes("bahamut") || source.includes("gamer.com.tw")) return "bahamut";
  if (source.includes("threads")) return "threads";
  if (source.includes("youtube") || source === "yt") return "youtube";
  if (source.includes("google")) return "google";
  if (source.includes("bing")) return "bing";
  if (source.includes("github")) return "github";
  return "other";
}

export function validateAnalyticsEvent(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "invalid_body" };
  }
  if (!ANALYTICS_EVENTS.includes(body.event)) return { error: "invalid_event" };
  if (!ANALYTICS_VIEWS.includes(body.view)) return { error: "invalid_view" };
  if (!ANALYTICS_LOCALES.includes(body.locale)) return { error: "invalid_locale" };
  return {
    value: {
      event: body.event,
      view: body.view,
      locale: body.locale,
      source: normalizeAnalyticsSource(body.source),
    },
  };
}

/** Taiwan calendar day (YYYY-MM-DD) for aggregate reporting. */
export function analyticsDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function parseAnalyticsDays(searchParams) {
  const raw = Number.parseInt(searchParams.get("days") ?? "", 10);
  if (!Number.isFinite(raw)) return 30;
  return Math.min(Math.max(raw, 1), 90);
}
