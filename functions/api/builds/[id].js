import { ensureSchema } from "../../_lib/db.js";
import { json, preflight, publicBuild, safeEqual, sha256Hex } from "../../_lib/http.js";

export function onRequestOptions(context) {
  return preflight(context.request);
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  await ensureSchema(env.DB);
  const row = await env.DB.prepare("SELECT * FROM builds WHERE id = ? AND status = 'visible'")
    .bind(params.id)
    .first();
  if (!row) return json(request, { error: "not_found" }, 404);
  return json(request, { build: publicBuild(row) });
}

/**
 * Delete a build: either the publisher's delete token
 * (X-Delete-Token header) or the site admin token
 * (X-Admin-Token header, compared with the ADMIN_TOKEN secret).
 */
export async function onRequestDelete(context) {
  const { request, env, params } = context;
  await ensureSchema(env.DB);
  const row = await env.DB.prepare("SELECT * FROM builds WHERE id = ?").bind(params.id).first();
  if (!row) return json(request, { error: "not_found" }, 404);

  const adminToken = request.headers.get("X-Admin-Token") ?? "";
  const isAdmin = Boolean(env.ADMIN_TOKEN) && safeEqual(adminToken, env.ADMIN_TOKEN);
  const deleteToken = request.headers.get("X-Delete-Token") ?? "";
  const isOwner =
    deleteToken.length > 0 && safeEqual(await sha256Hex(deleteToken), row.delete_token_hash);
  if (!isAdmin && !isOwner) return json(request, { error: "forbidden" }, 403);

  await env.DB.batch([
    env.DB.prepare("DELETE FROM builds WHERE id = ?").bind(params.id),
    env.DB.prepare("DELETE FROM build_likes WHERE build_id = ?").bind(params.id),
    env.DB.prepare("DELETE FROM build_reports WHERE build_id = ?").bind(params.id),
  ]);
  return json(request, { ok: true });
}
