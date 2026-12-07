/** 最近見た出品（詳細を開いたとき）。端末の localStorage に最大8件 */
export const RECENT_VIEWS_KEY = "oku-recent-views";
export const RECENT_VIEWS_MAX = 8;

export type RecentView = { id: string; title: string };

export function parseRecentViews(raw: unknown): RecentView[] {
  if (!Array.isArray(raw)) return [];
  const out: RecentView[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const id = typeof (item as { id?: unknown }).id === "string" ? (item as { id: string }).id.trim() : "";
    if (!id || seen.has(id)) continue;
    const titleRaw = (item as { title?: unknown }).title;
    const title = typeof titleRaw === "string" && titleRaw.trim() ? titleRaw.trim() : "無題";
    seen.add(id);
    out.push({ id, title });
    if (out.length >= RECENT_VIEWS_MAX) break;
  }
  return out;
}

/** いちばん新しいものを先頭に。同じIDは一つにまとめる */
export function recordRecentView(list: RecentView[], item: RecentView, max = RECENT_VIEWS_MAX): RecentView[] {
  const id = item.id.trim();
  if (!id) return list.slice(0, max);
  const title = item.title.trim() || "無題";
  return [{ id, title }, ...list.filter((v) => v.id !== id)].slice(0, max);
}

export function readRecentViews(): RecentView[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return parseRecentViews(JSON.parse(localStorage.getItem(RECENT_VIEWS_KEY) || "[]"));
  } catch {
    return [];
  }
}

export function writeRecentViews(list: RecentView[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(RECENT_VIEWS_KEY, JSON.stringify(parseRecentViews(list).slice(0, RECENT_VIEWS_MAX)));
  } catch {
    // 使えない環境では出さない
  }
}

export function clearRecentViews(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(RECENT_VIEWS_KEY);
  } catch {
    // ignore
  }
}

export function rememberRecentView(item: RecentView): RecentView[] {
  const next = recordRecentView(readRecentViews(), item);
  writeRecentViews(next);
  return next;
}
