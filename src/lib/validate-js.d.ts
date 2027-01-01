/** The Pages Functions validation module is plain JS shared with the Worker. */
declare module "*functions/_lib/validate.js" {
  export const WEAPON_TYPES: string[];
  export const LIMITS: Record<string, number>;
  export function parseBuildCode(code: unknown): { weaponId: string; style: string | null } | null;
  export function validatePublish(body: unknown): {
    value: {
      title: string;
      author: string;
      code: string;
      weaponId: string;
      weaponType: string;
      style: string | null;
      skills: { id: string; level: number }[];
      searchText: string;
    };
    error?: string;
  };
  export function parseListQuery(searchParams: URLSearchParams): {
    weaponType: string;
    weaponId: string;
    keyword: string;
    sort: string;
    limit: number;
    offset: number;
  };
  export function likePattern(keyword: string): string;
  export function shouldHide(reportCount: number): boolean;
  export function isRateLimited(recentCount: number): boolean;
}

declare module "*functions/_lib/analytics.js" {
  export function normalizeAnalyticsSource(value: unknown): string;
  export function validateAnalyticsEvent(body: unknown): {
    value?: { event: string; view: string; locale: string; source: string };
    error?: string;
  };
  export function analyticsDay(date?: Date): string;
  export function parseAnalyticsDays(searchParams: URLSearchParams): number;
}

declare module "*functions/_lib/http.js" {
  export function publicBuild(row: Record<string, unknown>): {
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
  };
}
