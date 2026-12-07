import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classifyFetchOutcome,
  confirmNotFoundEnded,
  isNotFoundStatus,
  isTransientHttpStatus,
  jstDateKey,
} from "../lib/check-failure";
import { applyCheckOutcome } from "../lib/daily-check";
import type { ArchiveRecord, ParsedListing } from "../lib/types";

const listing = (avail: "live" | "ended"): ParsedListing => ({
  id: "u1",
  source: "yahoo-auction",
  sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/u1",
  title: "テスト",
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
  availability: avail,
});

test("HTTP の一時的な失敗（通信エラー・5xx・429・タイムアウト）を判定する", () => {
  assert.equal(isTransientHttpStatus(0), true);
  assert.equal(isTransientHttpStatus(429), true);
  assert.equal(isTransientHttpStatus(500), true);
  assert.equal(isTransientHttpStatus(502), true);
  assert.equal(isTransientHttpStatus(503), true);
  assert.equal(isTransientHttpStatus(408), true);
  assert.equal(isTransientHttpStatus(404), false);
  assert.equal(isNotFoundStatus(404), true);
  assert.equal(isNotFoundStatus(410), true);
});

test("取得結果の分類：明示的な終了と一時的な失敗を取り違えない", () => {
  assert.equal(classifyFetchOutcome({ parsed: { status: "ended", listing: listing("ended") }, httpStatus: 200 }).kind, "ended");
  assert.equal(classifyFetchOutcome({ parsed: { status: "ok", listing: listing("live") }, httpStatus: 200 }).kind, "ok");
  assert.equal(classifyFetchOutcome({ parsed: { status: "error", message: "x" }, httpStatus: 502 }).kind, "transient");
  assert.equal(classifyFetchOutcome({ parsed: { status: "error", message: "x" }, httpStatus: 429 }).kind, "transient");
  assert.equal(classifyFetchOutcome({ parsed: { status: "ended", listing: listing("ended") }, httpStatus: 503 }).kind, "transient");
  assert.equal(classifyFetchOutcome({ parsed: { status: "error", message: "x" }, httpStatus: 404 }).kind, "not_found");
  assert.equal(classifyFetchOutcome({ parsed: { status: "error", message: "読めない" }, httpStatus: 422 }).kind, "parse_error");
});

test("404 は同じ日なら1回、別の日に2回目で終了とみなす", () => {
  const first = confirmNotFoundEnded([], "2026-12-07");
  assert.deepEqual(first, { dates: ["2026-12-07"], ended: false });
  const sameDay = confirmNotFoundEnded(first.dates, "2026-12-07");
  assert.equal(sameDay.ended, false);
  assert.equal(sameDay.dates.length, 1);
  const second = confirmNotFoundEnded(first.dates, "2026-12-08");
  assert.deepEqual(second, { dates: ["2026-12-07", "2026-12-08"], ended: true });
});

test("JST の日付キーは UTC 前日でも日本時間の日付になる", () => {
  assert.equal(jstDateKey("2026-12-06T16:00:00.000Z"), "2026-12-07");
});

const rec = (extra: Partial<ArchiveRecord> = {}): ArchiveRecord => ({
  id: "u1",
  source: "yahoo-auction",
  priceKind: "current_bid",
  detailLevel: "full",
  sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/u1",
  savedAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  availability: "live",
  title: "テスト",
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
  memo: "",
  ...extra,
});

test("一時的な失敗では終了にせず、明示的な終了と2日連続の404だけ終了にする", () => {
  const now = "2026-12-07T00:00:00.000Z"; // JST 12/07 09:00
  const later = "2026-12-08T00:00:00.000Z"; // JST 12/08 09:00
  const transient = applyCheckOutcome(rec(), { kind: "transient", httpStatus: 502 }, now);
  assert.equal(transient.availability, "live");
  assert.equal(transient.lastCheckedAt, undefined);
  assert.equal(transient.checkFailCount, 1);

  const ended = applyCheckOutcome(rec(), { kind: "ended", listing: listing("ended") }, now);
  assert.equal(ended.availability, "ended");
  assert.equal(ended.checkFailCount, undefined);

  const day1 = applyCheckOutcome(rec(), { kind: "not_found", httpStatus: 404 }, now);
  assert.equal(day1.availability, "live");
  const day2 = applyCheckOutcome(day1, { kind: "not_found", httpStatus: 404 }, later);
  assert.equal(day2.availability, "ended");
  assert.deepEqual(day2.notFoundDates, ["2026-12-07", "2026-12-08"]);
});
