import { ensureSchema } from "../_lib/db.js";
import { ipHash, json, preflight, publicBuild, randomHex, sha256Hex } from "../_lib/http.js";
import { isRateLimited, likePattern, LIMITS, parseListQuery, validatePublish } from "../_lib/validate.js";

export function onRequestOptions(context) {
  return preflight(context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  await ensureSchema(env.DB);
  const query = parseListQuery(new URL(request.url).searchParams);
  const where = ["status = 'visible'"];
  const params = [];
  if (query.weaponType) {
    where.push("weapon_type = ?");
    params.push(query.weaponType);
  }
  if (query.weaponId) {
    where.push("weapon_id = ?");
    params.push(query.weaponId);
  }
  if (query.keyword) {
    where.push("search_text LIKE ? ESCAPE '\\'");
    params.push(likePattern(query.keyword));
  }
  const order = query.sort === "likes" ? "likes DESC, created_at DESC" : "created_at DESC";
  const whereSql = where.join(" AND ");
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM builds WHERE ${whereSql}`)
    .bind(...params)
    .first();
  const { results } = await env.DB.prepare(
    `SELECT * FROM builds WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`,
  )
    .bind(...params, query.limit, query.offset)
    .all();
  return json(request, {
    builds: results.map(publicBuild),
    total: totalRow?.total ?? 0,
    limit: query.limit,
    offset: query.offset,
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  await ensureSchema(env.DB);
  let body;
  try {
    body = await request.json();
  } catch {
    return json(request, { error: "invalid_json" }, 400);
  }
  const { value, error } = validatePublish(body);
  if (error) return json(request, { error }, 400);

  const hash = await ipHash(request);
  const since = Date.now() - LIMITS.publishWindowMs;
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM builds WHERE ip_hash = ? AND created_at > ?",
  )
    .bind(hash, since)
    .first();
  if (isRateLimited(recent?.total ?? 0)) {
    return json(request, { error: "rate_limited" }, 429);
  }

  const id = randomHex(6);
  const deleteToken = randomHex(32);
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO builds
       (id, title, author, code, weapon_id, weapon_type, style, skills,
        search_text, likes, reports, status, delete_token_hash, ip_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'visible', ?, ?, ?)`,
  )
    .bind(
      id,
      value.title,
      value.author,
      value.code,
      value.weaponId,
      value.weaponType,
      value.style,
      JSON.stringify(value.skills),
      value.searchText,
      await sha256Hex(deleteToken),
      hash,
      now,
    )
    .run();
  return json(
    request,
    {
      build: {
        id,
        title: value.title,
        author: value.author,
        code: value.code,
        weaponId: value.weaponId,
        weaponType: value.weaponType,
        style: value.style,
        skills: value.skills,
        likes: 0,
        createdAt: now,
        sourceUrl: null,
      },
      deleteToken,
    },
    201,
  );
}
