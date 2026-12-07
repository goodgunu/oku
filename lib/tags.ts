/** 1件に付けられるタグの数と、1つのタグの長さの上限 */
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 20;

/** タグ1つをそろえる（前後の空白・先頭の # を外し、空白は1つに）。空なら null */
export function normalizeTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const tag = raw
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^#+/, "")
    .trim();
  if (!tag) return null;
  return [...tag].slice(0, MAX_TAG_LENGTH).join("").trim() || null;
}

/** タグの並びをそろえる（空と重複を外し、最大10個） */
export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const tag = normalizeTag(item);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/** タグを1つ足した結果（上限なら足さない） */
export function addTag(tags: string[] | undefined, raw: string): string[] {
  return normalizeTags([...(tags ?? []), raw]);
}

export function removeTag(tags: string[] | undefined, tag: string): string[] {
  const key = tag.toLowerCase();
  return (tags ?? []).filter((t) => t.toLowerCase() !== key);
}

/** 使われているタグを、多い順（同じなら名前順）に並べる */
export function tagsInUse(records: { tags?: string[] }[]): { tag: string; count: number }[] {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const r of records) {
    for (const t of r.tags ?? []) {
      const key = t.toLowerCase();
      const cur = counts.get(key);
      if (cur) cur.count += 1;
      else counts.set(key, { tag: t, count: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "ja"));
}

export function hasTag(record: { tags?: string[] }, tag: string | null): boolean {
  if (!tag) return true;
  const key = tag.toLowerCase();
  return (record.tags ?? []).some((t) => t.toLowerCase() === key);
}
