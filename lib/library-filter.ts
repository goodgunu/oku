import { classify, type Filter } from "@/lib/classify";
import { hasTag } from "@/lib/tags";
import type { ArchiveRecord, SourceId, WatchStatus } from "@/lib/types";

export type SourceFilter = "all" | SourceId;
export type WatchFilter = "all" | WatchStatus;

export const SOURCE_TABS: { id: SourceFilter; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "yahoo-auction", label: "ヤフオク" },
  { id: "paypay", label: "PayPayフリマ" },
  { id: "jmty", label: "ジモティー" },
  { id: "mercari", label: "メルカリ" },
];

export const WATCH_STATUS_LABELS: Record<WatchStatus, string> = {
  watching: "検討中",
  contacted: "入札・質問した",
  passed: "見送り",
  bought: "落札・購入した",
};

/** キーワード検索。空白で区切った言葉はすべて含むものだけ（タイトル・出品者・メモ・タグなど） */
export function matchesQuery(listing: ArchiveRecord, query: string): boolean {
  const needles = query.normalize("NFKC").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (needles.length === 0) return true;
  const haystack = [
    listing.title,
    listing.seller,
    listing.prefecture,
    listing.condition,
    listing.category,
    listing.priceLabel,
    listing.memo,
    ...(listing.memoEntries ?? []).map((e) => e.text),
    ...(listing.tags ?? []).map((t) => `${t} #${t}`),
  ]
    .filter(Boolean)
    .join(" ")
    .normalize("NFKC")
    .toLowerCase();
  return needles.every((n) => haystack.includes(n));
}

export function sourceCounts(
  listings: ArchiveRecord[],
  statusFilter: Filter,
  query: string,
  favoritesOnly: boolean,
  now = Date.now(),
  tagFilter: string | null = null,
): Record<SourceFilter, number> {
  const counts: Record<SourceFilter, number> = {
    all: 0,
    "yahoo-auction": 0,
    paypay: 0,
    jmty: 0,
    mercari: 0,
  };
  for (const item of listings) {
    if (statusFilter !== "all" && classify(item, now) !== statusFilter) continue;
    if (favoritesOnly && !item.favorite) continue;
    if (!matchesQuery(item, query)) continue;
    if (!hasTag(item, tagFilter)) continue;
    counts.all += 1;
    const src: SourceId = item.source || "yahoo-auction";
    counts[src] = (counts[src] ?? 0) + 1;
  }
  return counts;
}
