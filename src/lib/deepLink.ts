/**
 * Entity deep links from the prerendered landing pages, e.g.
 * `?view=skills&skill=ATTACK_BOOST` or `?view=driftstones&stone=MYSTERIOUS_X`
 * (mirrors the existing `monster=` / `weapon=` params).
 */

/** Return the param value only when it is a known entity id, else null. */
export function parseEntityParam(
  search: string,
  param: string,
  validIds: Iterable<string>,
): string | null {
  const value = new URLSearchParams(search).get(param);
  if (!value) return null;
  for (const id of validIds) {
    if (id === value) return value;
  }
  return null;
}

/** Move the item with `id` to the front; order is otherwise unchanged. */
export function pinFirst<T extends { id: string }>(items: T[], id: string | null): T[] {
  if (!id) return items;
  const index = items.findIndex((item) => item.id === id);
  if (index <= 0) return items;
  return [items[index], ...items.slice(0, index), ...items.slice(index + 1)];
}

/**
 * Drop the entity param from the address bar once the visitor starts
 * browsing on their own, so a reload does not re-pin/re-scroll.
 */
export function clearEntityParam(param: string): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(param)) return;
  url.searchParams.delete(param);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}
