import type { ArchiveRecord, SourceId } from "@/lib/types";

export type WatchKind = "keyword" | "seller";
export type WatchSource = "all" | SourceId;

export type WatchRule = {
  id: string;
  kind: WatchKind;
  query: string;
  source: WatchSource;
  createdAt: string;
};

export type WatchSearchLink = {
  source: SourceId;
  label: string;
  url: string;
};

const VALID_SOURCES = new Set<WatchSource>(["all", "yahoo-auction", "mercari", "paypay", "jmty"]);

export function sanitizeWatchInput(input: {
  kind?: unknown;
  query?: unknown;
  source?: unknown;
}): { kind: WatchKind; query: string; source: WatchSource } | null {
  const kind: WatchKind = input.kind === "seller" ? "seller" : "keyword";
  const query = typeof input.query === "string" ? input.query.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (!query) return null;
  const source: WatchSource =
    typeof input.source === "string" && VALID_SOURCES.has(input.source as WatchSource)
      ? (input.source as WatchSource)
      : "all";
  return { kind, query, source };
}

/** キーワード・出品者ウォッチから各サイトの新着検索URLを組み立てる */
export function buildWatchSearchLinks(rule: Pick<WatchRule, "kind" | "query" | "source">): WatchSearchLink[] {
  const q = encodeURIComponent(rule.query);
  const targets: SourceId[] =
    rule.source === "all" ? ["yahoo-auction", "mercari", "paypay", "jmty"] : [rule.source];

  return targets.map((src) => {
    switch (src) {
      case "yahoo-auction":
        return {
          source: "yahoo-auction",
          label: "ヤフオク新着",
          url:
            rule.kind === "seller"
              ? `https://auctions.yahoo.co.jp/seller/${q}`
              : `https://auctions.yahoo.co.jp/search/search?p=${q}&s1=new&o1=d`,
        };
      case "mercari":
        return {
          source: "mercari",
          label: "メルカリ新着",
          url: `https://jp.mercari.com/search?keyword=${q}&sort=created_time&order=desc`,
        };
      case "paypay":
        return {
          source: "paypay",
          label: "Yahoo!フリマ新着",
          url: `https://paypayfleamarket.yahoo.co.jp/search/${q}?sort=openTime&order=desc`,
        };
      case "jmty":
        return {
          source: "jmty",
          label: "ジモティー新着",
          url: `https://jmty.jp/all/sale?keyword=${q}`,
        };
    }
  });
}

/** 保存済み一覧のうち、このウォッチ条件に一致する件数を数える */
export function countMatchingRecords(
  rule: Pick<WatchRule, "kind" | "query" | "source">,
  records: Pick<ArchiveRecord, "title" | "seller" | "category" | "source">[],
): number {
  const needle = rule.query.toLowerCase();
  return records.filter((r) => {
    if (rule.source !== "all" && r.source !== rule.source) return false;
    if (rule.kind === "seller") {
      return (r.seller || "").toLowerCase().includes(needle);
    }
    const hay = `${r.title || ""} ${r.category || ""} ${r.seller || ""}`.toLowerCase();
    return hay.includes(needle);
  }).length;
}
