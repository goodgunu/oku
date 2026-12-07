import assert from "node:assert/strict";
import { test } from "node:test";
import { isDueForDailyCheck } from "../lib/daily-check";
import { checkDue } from "../lib/price-history";
import type { ArchiveRecord } from "../lib/types";

const NOW = Date.parse("2026-12-07T22:00:00.000Z");

function record(overrides: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "u1178000001",
    source: "yahoo-auction",
    sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/u1178000001",
    title: "テスト出品",
    priceYen: 15000,
    priceLabel: "15,000円",
    priceKind: "current_bid",
    availability: "live",
    detailLevel: "full",
    photos: [],
    savedAt: "2026-10-20T00:00:00.000Z",
    updatedAt: "2026-10-28T00:00:00.000Z",
    ...overrides,
  };
}

test("「落札・購入した」は毎朝の確認対象外。終了済みの判定は checkDue のまま", () => {
  const due = record({ lastCheckedAt: "2026-12-06T20:00:00.000Z" });
  assert.equal(checkDue(due, NOW), true);
  assert.equal(isDueForDailyCheck(due, NOW), true);
  assert.equal(isDueForDailyCheck({ ...due, watchStatus: "bought" }, NOW), false);
  assert.equal(isDueForDailyCheck({ ...due, watchStatus: "watching" }, NOW), true);
  const ended = record({ availability: "ended", lastCheckedAt: "2026-12-06T20:00:00.000Z" });
  assert.equal(checkDue(ended, NOW), false);
  assert.equal(isDueForDailyCheck(ended, NOW), false);
});
