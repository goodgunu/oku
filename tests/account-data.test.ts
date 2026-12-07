import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DELETE_ALL_PHRASE,
  buildAccountExport,
  exportFileStamp,
  isDeleteAllConfirmed,
} from "../lib/account-data";
import type { ArchiveRecord } from "../lib/types";

function rec(id: string): ArchiveRecord {
  return {
    id,
    source: "yahoo-auction",
    priceKind: "current_bid",
    detailLevel: "full",
    sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/x1",
    savedAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    availability: "live",
    title: "テスト出品",
    priceYen: 1000,
    priceLabel: "1,000円",
    bidCount: null,
    seller: "",
    sellerId: "",
    endTime: "",
    endTimeLabel: "",
    condition: "",
    prefecture: "",
    shipping: "",
    description: "",
    buyNowYen: null,
    photos: [],
    memo: "メモ",
    tags: ["本命"],
  };
}

test("すべて消す と一致する確認だけ通す", () => {
  assert.equal(isDeleteAllConfirmed({ confirm: DELETE_ALL_PHRASE }), true);
  assert.equal(isDeleteAllConfirmed({ confirm: "  すべて消す  " }), true);
  assert.equal(isDeleteAllConfirmed({ confirm: "全部消す" }), false);
  assert.equal(isDeleteAllConfirmed({ confirm: "" }), false);
  assert.equal(isDeleteAllConfirmed({}), false);
  assert.equal(isDeleteAllConfirmed(null), false);
});

test("書き出しJSONは出品・ウォッチ・通知設定をまとめる", () => {
  const payload = buildAccountExport({
    listings: [rec("x1")],
    watchlist: [{ id: "w1", kind: "keyword", query: "ニコン", source: "all", createdAt: "2026-12-01T00:00:00Z" }],
    notifySettings: { enabled: true, minDropYen: 1000 },
    notifyHistory: [{ dateKey: "2026-12-01" }],
    exportedAt: "2026-12-07T01:00:00.000Z",
  });
  assert.equal(payload.app, "おく");
  assert.equal(payload.exportedAt, "2026-12-07T01:00:00.000Z");
  assert.equal(payload.listings.length, 1);
  assert.equal(payload.listings[0].memo, "メモ");
  assert.deepEqual(payload.listings[0].tags, ["本命"]);
  assert.equal(payload.watchlist[0].query, "ニコン");
  assert.deepEqual(payload.notifySettings, { enabled: true, minDropYen: 1000 });
  assert.equal(Array.isArray(payload.notifyHistory), true);
});

test("書き出しファイル名の日付は日本時間", () => {
  // 2026-12-06 15:00 UTC = 2026-12-07 00:00 JST
  assert.equal(exportFileStamp("2026-12-06T15:00:00.000Z"), "20261207");
  assert.equal(exportFileStamp("2026-12-06T14:59:00.000Z"), "20261206");
});
