import { classify } from "@/lib/classify";
import { matchesQuery } from "@/lib/library-filter";
import type { ArchiveRecord } from "@/lib/types";

export type SoldHistoryStats = {
  count: number;
  averageYen: number;
  medianYen: number;
  minYen: number;
  maxYen: number;
};

function endedPrice(r: ArchiveRecord, now: number): number | null {
  if (classify(r, now) !== "ended") return null;
  const price = r.finalPriceYen ?? r.priceYen;
  return typeof price === "number" && Number.isFinite(price) && price > 0 ? price : null;
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** 自分の終了済み出品をキーワードで探し、件数・平均・中央値・幅を出す。0件なら null */
export function searchSoldHistory(
  records: ArchiveRecord[],
  query: string,
  now: number = Date.now(),
): SoldHistoryStats | null {
  const needle = query.normalize("NFKC").trim();
  if (!needle) return null;
  const prices: number[] = [];
  for (const r of records) {
    if (!matchesQuery(r, needle)) continue;
    const price = endedPrice(r, now);
    if (price == null) continue;
    prices.push(price);
  }
  if (prices.length === 0) return null;
  prices.sort((a, b) => a - b);
  const sum = prices.reduce((s, n) => s + n, 0);
  return {
    count: prices.length,
    averageYen: Math.round(sum / prices.length),
    medianYen: median(prices),
    minYen: prices[0],
    maxYen: prices[prices.length - 1],
  };
}
