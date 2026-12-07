import assert from "node:assert/strict";
import { test } from "node:test";
import { searchSoldHistory } from "../lib/sold-history";
import type { ArchiveRecord } from "../lib/types";

const NOW = Date.parse("2026-12-07T00:00:00Z");
function rec(id: string, extra: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id,
    source: "yahoo-auction",
    priceKind: "current_bid",
    detailLevel: "full",
    sourceUrl: "",
    savedAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    availability: "ended",
    title: "ニコン Z6 ボディ",
    priceYen: 100000,
    priceLabel: "100,000円",
    bidCount: null,
    seller: "taro",
    sellerId: "",
    endTime: "",
    endTimeLabel: "",
    condition: "",
    prefecture: "",
    shipping: "",
    description: "",
    buyNowYen: null,
    photos: [],
    memo: "",
    ...extra,
  };
}

test("キーワードに合う終了済みの価格から件数・平均・中央値・幅を出す", () => {
  const records = [
    rec("a", { finalPriceYen: 90000 }),
    rec("b", { title: "ニコン Z6 レンズ", finalPriceYen: 120000 }),
    rec("c", { title: "ニコン Z6", priceYen: 150000 }),
    rec("live", { availability: "live", title: "ニコン Z6", priceYen: 1 }),
    rec("other", { title: "キヤノン R6", finalPriceYen: 200000 }),
  ];
  assert.deepEqual(searchSoldHistory(records, "ニコン Z6", NOW), {
    count: 3,
    averageYen: 120000,
    medianYen: 120000,
    minYen: 90000,
    maxYen: 150000,
  });
});

test("空の検索語や0件は null。偶数件の中央値は真ん中2つの平均", () => {
  assert.equal(searchSoldHistory([rec("a")], "  ", NOW), null);
  assert.equal(searchSoldHistory([rec("a", { title: "ニコン" })], "キヤノン", NOW), null);
  const two = [rec("a", { finalPriceYen: 100 }), rec("b", { finalPriceYen: 200 })];
  assert.equal(searchSoldHistory(two, "ニコン", NOW)?.medianYen, 150);
  assert.equal(searchSoldHistory(two, "ニコン", NOW)?.averageYen, 150);
});
