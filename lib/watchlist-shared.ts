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

type MatchRecord = Pick<ArchiveRecord, "title" | "seller" | "category" | "source"> & { sellerId?: string };

function fold(text: string): string {
  return text.normalize("NFKC").toLowerCase();
}

/** 保存した1件が、このウォッチ条件に一致するか（キーワードは空白で区切った言葉がすべて含まれること） */
export function recordMatchesRule(rule: Pick<WatchRule, "kind" | "query" | "source">, r: MatchRecord): boolean {
  const recordSource: SourceId = r.source || "yahoo-auction";
  if (rule.source !== "all" && recordSource !== rule.source) return false;
  const words = fold(rule.query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  if (rule.kind === "seller") {
    const hay = fold(`${r.seller || ""} ${r.sellerId || ""}`);
    return words.every((w) => hay.includes(w));
  }
  const hay = fold(`${r.title || ""} ${r.category || ""} ${r.seller || ""}`);
  return words.every((w) => hay.includes(w));
}

/** 一致したウォッチ条件の文言（重複なし） */
export function matchingRuleQueries(rules: Pick<WatchRule, "kind" | "query" | "source">[], r: MatchRecord): string[] {
  const out: string[] = [];
  for (const rule of rules) {
    if (recordMatchesRule(rule, r) && !out.includes(rule.query)) out.push(rule.query);
  }
  return out;
}

/** 保存済み一覧のうち、このウォッチ条件に一致する件数を数える */
export function countMatchingRecords(rule: Pick<WatchRule, "kind" | "query" | "source">, records: MatchRecord[]): number {
  return records.filter((r) => recordMatchesRule(rule, r)).length;
}
