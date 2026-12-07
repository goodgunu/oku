import assert from "node:assert/strict";
import { test } from "node:test";
import { compareBidLimit, parseBidLimitYen } from "../lib/bid-limit";
import { formatPriceSum, libraryTotals, listingPriceYen, sumPrices } from "../lib/listing-totals";

test("入札上限の入力を円の整数にする", () => {
  assert.equal(parseBidLimitYen(""), null);
  assert.equal(parseBidLimitYen("  "), null);
  assert.equal(parseBidLimitYen(null), null);
  assert.equal(parseBidLimitYen("3,000"), 3000);
  assert.equal(parseBidLimitYen("3000円"), 3000);
  assert.equal(parseBidLimitYen(12000), 12000);
  assert.equal(parseBidLimitYen("0"), "invalid");
  assert.equal(parseBidLimitYen("-1"), "invalid");
  assert.equal(parseBidLimitYen("abc"), "invalid");
});

test("現在価格と入札上限を比較する", () => {
  assert.equal(compareBidLimit(1000, null), null);
  assert.equal(compareBidLimit(8000, 10000)?.status, "under");
  assert.equal(compareBidLimit(8000, 10000)?.label, "上限まであと2,000円");
  assert.equal(compareBidLimit(10000, 10000)?.status, "at");
  assert.equal(compareBidLimit(12000, 10000)?.status, "over");
  assert.equal(compareBidLimit(12000, 10000)?.label, "上限を2,000円超えています");
  assert.equal(compareBidLimit(null, 10000)?.status, "no_price");
});

test("出品中と終了の価格を合計する", () => {
  const items = [
    { availability: "live", priceYen: 1000, favorite: true },
    { availability: "live", priceYen: 2500, favorite: false },
    { availability: "ended", priceYen: 900, finalPriceYen: 800, favorite: true },
    { availability: "live", priceYen: null, favorite: false },
  ];
  assert.equal(listingPriceYen(items[0]), 1000);
  assert.equal(listingPriceYen(items[2]), 800);
  const all = sumPrices(items);
  assert.equal(all.sumYen, 4300);
  assert.equal(all.counted, 3);
  assert.equal(all.missing, 1);
  const totals = libraryTotals(items);
  assert.equal(totals.live.sumYen, 3500);
  assert.equal(totals.favorites.sumYen, 1800);
  assert.equal(formatPriceSum(totals.live), "3,500円（2件）・価格なし1件");
});
