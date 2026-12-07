import { formatYen } from "@/lib/format";

export type PriceSum = {
  counted: number;
  missing: number;
  sumYen: number;
};

export type ListingPriceSource = {
  availability?: string;
  priceYen?: number | null;
  finalPriceYen?: number | null;
};

/** 出品中は現在価格、終了は最終価格（なければ現在価格） */
export function listingPriceYen(item: ListingPriceSource): number | null {
  const yen = item.availability === "ended" ? item.finalPriceYen ?? item.priceYen : item.priceYen;
  return yen != null && Number.isFinite(yen) ? yen : null;
}

export function sumPrices(items: ReadonlyArray<ListingPriceSource>): PriceSum {
  let counted = 0;
  let missing = 0;
  let sumYen = 0;
  for (const item of items) {
    const yen = listingPriceYen(item);
    if (yen == null) {
      missing += 1;
    } else {
      counted += 1;
      sumYen += yen;
    }
  }
  return { counted, missing, sumYen };
}

export function formatPriceSum(sum: PriceSum): string | null {
  if (sum.counted === 0) return null;
  const base = `${formatYen(sum.sumYen)}（${sum.counted}件）`;
  return sum.missing > 0 ? `${base}・価格なし${sum.missing}件` : base;
}

export function libraryTotals(listings: ReadonlyArray<ListingPriceSource & { favorite?: boolean; availability?: string }>) {
  return {
    live: sumPrices(listings.filter((item) => item.availability === "live")),
    favorites: sumPrices(listings.filter((item) => item.favorite)),
    all: sumPrices(listings),
  };
}
