import { ensureSchema } from "../../../_lib/db.js";
import { ipHash, json, preflight } from "../../../_lib/http.js";
import { shouldHide } from "../../../_lib/validate.js";

export function onRequestOptions(context) {
  return preflight(context.request);
}

/**
 * Report once per IP hash. At the threshold the build is auto-hidden
 * (status = 'hidden') pending admin review/deletion.
 */
export async function onRequestPost(context) {
  const { request, env, params } = context;
  await ensureSchema(env.DB);
  const row = await env.DB.prepare(
    "SELECT reports FROM builds WHERE id = ? AND status = 'visible'",
  )
    .bind(params.id)
    .first();
  if (!row) return json(request, { error: "not_found" }, 404);

  const hash = await ipHash(request);
  const inserted = await env.DB.prepare(
    "INSERT OR IGNORE INTO build_reports (build_id, ip_hash, created_at) VALUES (?, ?, ?)",
  )
    .bind(params.id, hash, Date.now())
    .run();
  if (inserted.meta.changes === 0) {
    return json(request, { reports: row.reports, reported: false, hidden: false });
  }
  const reports = row.reports + 1;
  const hidden = shouldHide(reports);
  await env.DB.prepare("UPDATE builds SET reports = ?, status = ? WHERE id = ?")
    .bind(reports, hidden ? "hidden" : "visible", params.id)
    .run();
  return json(request, { reports, reported: true, hidden });
}
