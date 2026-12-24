import { ensureSchema } from "../../../_lib/db.js";
import { ipHash, json, preflight } from "../../../_lib/http.js";

export function onRequestOptions(context) {
  return preflight(context.request);
}

/** Like once per IP hash; repeat likes are a no-op returning current count. */
export async function onRequestPost(context) {
  const { request, env, params } = context;
  await ensureSchema(env.DB);
  const row = await env.DB.prepare(
    "SELECT likes FROM builds WHERE id = ? AND status = 'visible'",
  )
    .bind(params.id)
    .first();
  if (!row) return json(request, { error: "not_found" }, 404);

  const hash = await ipHash(request);
  const inserted = await env.DB.prepare(
    "INSERT OR IGNORE INTO build_likes (build_id, ip_hash, created_at) VALUES (?, ?, ?)",
  )
    .bind(params.id, hash, Date.now())
    .run();
  if (inserted.meta.changes > 0) {
    await env.DB.prepare("UPDATE builds SET likes = likes + 1 WHERE id = ?").bind(params.id).run();
    return json(request, { likes: row.likes + 1, liked: true });
  }
  return json(request, { likes: row.likes, liked: false });
}
