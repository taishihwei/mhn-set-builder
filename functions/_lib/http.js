/**
 * Shared HTTP helpers for the community builds Pages Functions:
 * CORS (mhnice + the GitHub Pages mirror), JSON responses, hashing.
 */

const ALLOWED_ORIGINS = new Set([
  "https://mhnice.pages.dev",
  "https://taishihwei.github.io",
]);

export function corsHeaders(request) {
  const origin = request.headers.get("Origin") ?? "";
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Delete-Token, X-Admin-Token",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(request) },
  });
}

export function preflight(request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Hash the client IP so raw addresses are never stored. */
export async function ipHash(request) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return sha256Hex(`mhnice-community:${ip}`);
}

export function randomHex(bytes) {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return [...buffer].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Constant-time-ish comparison for token hashes / admin token. */
export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function publicBuild(row) {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    code: row.code,
    weaponId: row.weapon_id,
    weaponType: row.weapon_type,
    style: row.style,
    skills: JSON.parse(row.skills || "[]"),
    likes: row.likes,
    createdAt: row.created_at,
    sourceUrl: row.source_url ?? null,
  };
}
