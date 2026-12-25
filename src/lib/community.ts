import { computeStats, encodeBuild, type SkillTotal } from "./game";

/**
 * Community card skill order: actual level (capped at max) descending,
 * then maxed-out skills first, then skill name.
 */
export function sortCommunitySkills(skills: SkillTotal[]): SkillTotal[] {
  return [...skills].sort((a, b) => {
    const actualA = Math.min(a.level, a.skill.max);
    const actualB = Math.min(b.level, b.skill.max);
    if (actualA !== actualB) return actualB - actualA;
    const maxedA = a.level >= a.skill.max ? 0 : 1;
    const maxedB = b.level >= b.skill.max ? 0 : 1;
    if (maxedA !== maxedB) return maxedA - maxedB;
    return a.skill.name.localeCompare(b.skill.name);
  });
}
import type { Build, GameData } from "../types";

/**
 * Client for the community builds API (Pages Functions + D1 on mhnice).
 * On mhnice the API is same-origin; the GitHub Pages mirror (and local
 * dev) call the mhnice origin cross-origin (CORS allows both sites).
 */
export interface CommunityBuild {
  id: string;
  title: string;
  author: string;
  code: string;
  weaponId: string;
  weaponType: string;
  style: string | null;
  skills: { id: string; level: number }[];
  likes: number;
  createdAt: number;
  sourceUrl: string | null;
}

export interface CommunityList {
  builds: CommunityBuild[];
  total: number;
  limit: number;
  offset: number;
}

export function apiBase(hostname: string): string {
  return hostname === "mhnice.pages.dev" ? "" : "https://mhnice.pages.dev";
}

function base(): string {
  try {
    return apiBase(window.location.hostname);
  } catch {
    return "https://mhnice.pages.dev";
  }
}

export class CommunityApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base()}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new CommunityApiError("network", 0);
  }
  const body = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new CommunityApiError(body.error ?? "unknown", response.status);
  return body;
}

export interface ListParams {
  weaponType?: string;
  q?: string;
  sort?: "newest" | "likes";
  limit?: number;
  offset?: number;
}

export function listCommunityBuilds(params: ListParams): Promise<CommunityList> {
  const search = new URLSearchParams();
  if (params.weaponType) search.set("weaponType", params.weaponType);
  if (params.q) search.set("q", params.q);
  if (params.sort) search.set("sort", params.sort);
  search.set("limit", String(params.limit ?? 20));
  search.set("offset", String(params.offset ?? 0));
  return request<CommunityList>(`/api/builds?${search.toString()}`);
}

/**
 * Build the publish payload. The skill summary and search text are
 * computed here because the frontend has the game data (all locales'
 * names included via aliases); the backend validates shapes/lengths.
 */
export function publishPayload(data: GameData, build: Build, title: string, author: string) {
  const stats = computeStats(data, build);
  const weapon = stats.weapon;
  const skills = stats.skills.map((total) => ({
    id: total.skill.id,
    level: Math.min(total.level, total.skill.max),
  }));
  const searchParts = [
    weapon?.name ?? "",
    weapon?.aliases ?? "",
    weapon?.seriesName ?? "",
    ...stats.skills.flatMap((total) => [total.skill.name, total.skill.aliases ?? ""]),
    ...stats.armor.flatMap((entry) => (entry ? [entry.piece.name, entry.piece.aliases ?? ""] : [])),
  ];
  return {
    title: title.trim(),
    author: author.trim(),
    code: encodeBuild(build),
    weaponId: weapon?.id ?? "",
    weaponType: weapon?.type ?? "",
    skills,
    searchText: searchParts.join(" ").slice(0, 1000),
  };
}

export async function publishCommunityBuild(
  data: GameData,
  build: Build,
  title: string,
  author: string,
): Promise<{ build: CommunityBuild; deleteToken: string }> {
  return request("/api/builds", {
    method: "POST",
    body: JSON.stringify(publishPayload(data, build, title, author)),
  });
}

export function likeCommunityBuild(id: string): Promise<{ likes: number; liked: boolean }> {
  return request(`/api/builds/${encodeURIComponent(id)}/like`, { method: "POST" });
}

export function reportCommunityBuild(
  id: string,
): Promise<{ reports: number; reported: boolean; hidden: boolean }> {
  return request(`/api/builds/${encodeURIComponent(id)}/report`, { method: "POST" });
}

export function deleteCommunityBuild(id: string, deleteToken: string): Promise<{ ok: boolean }> {
  return request(`/api/builds/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "X-Delete-Token": deleteToken },
  });
}

/**
 * Admin delete: the token is only ever sent to this site's own API
 * (same-origin on mhnice, the mhnice origin from the mirror).
 * A wrong token comes back as CommunityApiError with status 403.
 */
export function adminDeleteCommunityBuild(id: string, adminToken: string): Promise<{ ok: boolean }> {
  return request(`/api/builds/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "X-Admin-Token": adminToken },
  });
}

/* ------------------------------------------------------- local records */

const AUTHOR_KEY = "mhn-community/author";
const TOKENS_KEY = "mhn-community/delete-tokens";
const LIKED_KEY = "mhn-community/liked";
const REPORTED_KEY = "mhn-community/reported";
const ADMIN_TOKEN_KEY = "mhn-admin-token";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be unavailable in private mode */
  }
}

export function loadAuthorName(): string {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveAuthorName(name: string) {
  try {
    localStorage.setItem(AUTHOR_KEY, name);
  } catch {
    /* ignore */
  }
}

export function loadDeleteTokens(): Record<string, string> {
  return readJson(TOKENS_KEY, {});
}

export function saveDeleteToken(id: string, token: string) {
  writeJson(TOKENS_KEY, { ...loadDeleteTokens(), [id]: token });
}

export function removeDeleteToken(id: string) {
  const tokens = loadDeleteTokens();
  delete tokens[id];
  writeJson(TOKENS_KEY, tokens);
}

export function loadLikedIds(): string[] {
  return readJson(LIKED_KEY, []);
}

export function saveLikedId(id: string) {
  writeJson(LIKED_KEY, [...new Set([...loadLikedIds(), id])]);
}

export function loadReportedIds(): string[] {
  return readJson(REPORTED_KEY, []);
}

export function saveReportedId(id: string) {
  writeJson(REPORTED_KEY, [...new Set([...loadReportedIds(), id])]);
}

/* Admin token: kept only in this browser's localStorage so the site
 * owner stays in admin mode across visits; cleared on exit or when
 * the API rejects it (403). Never logged. */
export function loadAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveAdminToken(token: string) {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    /* ignore */
  }
}

export function clearAdminToken() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
