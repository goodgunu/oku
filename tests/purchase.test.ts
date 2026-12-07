import assert from "node:assert/strict";
import { test } from "node:test";
import { buildListingsCsv } from "../lib/export";
import type { ArchiveRecord } from "../lib/types";
import {
  defaultPaidYen,
  formatMonthlySpendLine,
  formatPurchasedDate,
  monthlySpend,
  parsePurchasedAt,
  todayJstDateKey,
} from "../lib/purchase";

test("parsePurchasedAt normalizes dates to JST YYYY-MM-DD", () => {
  assert.equal(parsePurchasedAt("2026-12-07"), "2026-12-07");
  assert.equal(parsePurchasedAt("2026-12-07T01:00:00.000Z"), "2026-12-07"); // 10:00 JST
  assert.equal(parsePurchasedAt("2026-12-06T16:00:00.000Z"), "2026-12-07"); // 01:00 JST
  assert.equal(parsePurchasedAt(""), null);
  assert.equal(parsePurchasedAt("n/a"), "invalid");
  assert.equal(todayJstDateKey(Date.parse("2026-12-07T01:00:00.000Z")), "2026-12-07");
});

test("monthlySpend groups paid amounts by purchase month and formats a summary", () => {
  const rows = monthlySpend([
    { paidYen: 8000, purchasedAt: "2026-12-02", watchStatus: "bought" },
    { paidYen: 2000, purchasedAt: "2026-12-15", watchStatus: "bought" },
    { paidYen: 5000, purchasedAt: "2026-11-30", watchStatus: "bought" },
    { paidYen: 1000, purchasedAt: undefined, watchStatus: "bought" },
    { paidYen: null, purchasedAt: "2026-12-01", watchStatus: "bought" },
    { paidYen: 0, purchasedAt: "2026-12-01", watchStatus: "watching" },
  ]);
  assert.deepEqual(
    rows.map((row) => ({ yearMonth: row.yearMonth, count: row.count, sumYen: row.sumYen, label: row.label })),
    [
      { yearMonth: "2026-12", count: 2, sumYen: 10000, label: "2026年12月" },
      { yearMonth: "2026-11", count: 1, sumYen: 5000, label: "2026年11月" },
      { yearMonth: "unknown", count: 1, sumYen: 1000, label: "日付なし" },
    ],
  );
  const now = Date.parse("2026-12-07T01:00:00.000Z");
  assert.equal(
    formatMonthlySpendLine(rows, now),
    "今月の支払い 10,000円（2件）／記録の合計 16,000円（4件）",
  );
  assert.equal(formatPurchasedDate("2026-12-07"), "2026年12月7日");
  assert.equal(defaultPaidYen({ finalPriceYen: 12000, priceYen: 15000, paidYen: undefined }), 12000);
  assert.equal(defaultPaidYen({ finalPriceYen: null, priceYen: 15000, paidYen: 9000 }), 9000);
});

test("CSV includes paid amount, purchase date, and condition rank", () => {
  const rec = {
    id: "u1",
    source: "mercari",
    sourceUrl: "https://jp.mercari.com/item/m1",
    title: "テスト",
    priceYen: 10000,
    priceLabel: "10,000円",
    priceKind: "price",
    buyNowYen: null,
    bidCount: null,
    seller: "",
    sellerId: "",
    condition: "新品、未使用",
    shipping: "",
    prefecture: "",
    category: "",
    endTime: "",
    endTimeLabel: "",
    postedAt: null,
    description: "",
    availability: "ended",
    detailLevel: "full",
    photos: [],
    savedAt: "2026-10-20T00:00:00.000Z",
    updatedAt: "2026-12-07T00:00:00.000Z",
    memo: "",
    paidYen: 8500,
    purchasedAt: "2026-12-07",
    watchStatus: "bought",
  } as ArchiveRecord;
  const csv = buildListingsCsv([rec]);
  const header = csv.split("\r\n")[0];
  assert.ok(header.includes("状態ランク"));
  assert.ok(header.includes("支払額"));
  assert.ok(header.includes("購入日"));
  assert.ok(csv.includes("新品"));
  assert.ok(csv.includes("8500"));
  assert.ok(csv.includes("2026年12月7日"));
});
