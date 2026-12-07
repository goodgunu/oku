/** 一覧の今の並び（絞り込み・並べ替え後）を、詳細の前後移動で使う */
export const LIBRARY_NAV_KEY = "oku-library-nav";

export function parseLibraryNavIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || !item.trim()) continue;
    if (!ids.includes(item)) ids.push(item);
  }
  return ids;
}

export function neighbors(
  ids: readonly string[],
  currentId: string,
): { prevId: string | null; nextId: string | null; index: number; total: number } | null {
  const i = ids.indexOf(currentId);
  if (i < 0) return null;
  return {
    prevId: i > 0 ? ids[i - 1]! : null,
    nextId: i < ids.length - 1 ? ids[i + 1]! : null,
    index: i + 1,
    total: ids.length,
  };
}

/** 今の一覧に current があればそれを使い、なければ保存順 */
export function resolveNavIds(currentId: string, sessionIds: string[], savedIds: string[]): string[] {
  if (sessionIds.includes(currentId)) return sessionIds;
  return savedIds;
}

export function readLibraryNavIds(): string[] {
  if (typeof sessionStorage === "undefined") return [];
  try {
    return parseLibraryNavIds(JSON.parse(sessionStorage.getItem(LIBRARY_NAV_KEY) || "[]"));
  } catch {
    return [];
  }
}

export function writeLibraryNavIds(ids: string[]): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(LIBRARY_NAV_KEY, JSON.stringify(parseLibraryNavIds(ids)));
  } catch {
    // 保存できない環境では前後移動を保存順に任せる
  }
}
