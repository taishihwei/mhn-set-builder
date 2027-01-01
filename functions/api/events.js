import {
  analyticsDay,
  parseAnalyticsDays,
  validateAnalyticsEvent,
} from "../_lib/analytics.js";
import { ensureSchema } from "../_lib/db.js";
import { json, preflight, safeEqual } from "../_lib/http.js";

const ALLOWED_ORIGINS = new Set([
  "https://mhnice.pages.dev",
  "https://taishihwei.github.io",
]);

export function onRequestOptions(context) {
  return preflight(context.request);
}

/**
 * Record one aggregate product event. The row is a daily counter only;
 * request IP, user agent and referrer are not stored.
 */
export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return json(request, { error: "forbidden_origin" }, 403);
  }

  const text = await request.text();
  if (text.length > 2048) return json(request, { error: "payload_too_large" }, 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json(request, { error: "invalid_json" }, 400);
  }
  const { value, error } = validateAnalyticsEvent(body);
  if (error) return json(request, { error }, 400);

  await ensureSchema(env.DB);
  await env.DB.prepare(
    `INSERT INTO analytics_daily (day, event, view, locale, source, count)
     VALUES (?, ?, ?, ?, ?, 1)
     ON CONFLICT(day, event, view, locale, source)
     DO UPDATE SET count = count + 1`,
  )
    .bind(analyticsDay(), value.event, value.view, value.locale, value.source)
    .run();
  return json(request, { ok: true }, 202);
}

/** Admin-only aggregate summary for the last 1-90 Taiwan calendar days. */
export async function onRequestGet(context) {
  const { request, env } = context;
  const token = request.headers.get("X-Admin-Token") ?? "";
  if (!env.ADMIN_TOKEN || !safeEqual(token, env.ADMIN_TOKEN)) {
    return json(request, { error: "forbidden" }, 403);
  }

  const days = parseAnalyticsDays(new URL(request.url).searchParams);
  const since = analyticsDay(new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000));
  await ensureSchema(env.DB);
  const { results } = await env.DB.prepare(
    `SELECT day, event, view, locale, source, count
       FROM analytics_daily
      WHERE day >= ?
      ORDER BY day DESC, event, view, locale, source`,
  )
    .bind(since)
    .all();
  return json(request, { days, since, rows: results });
}
