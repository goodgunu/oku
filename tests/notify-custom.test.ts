import test from "node:test";
import assert from "node:assert/strict";
import {
  detectEndingSoonEvent,
  digestText,
  filterEventsForSettings,
  isInQuietHours,
  normalizeNotifySettings,
  type NotifyEvent,
} from "../lib/notify";
import { buildWatchSearchLinks, countMatchingRecords, sanitizeWatchInput } from "../lib/watchlist";
import type { ArchiveRecord } from "../lib/types";

function makeRecord(overrides: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "rec-1",
    source: "yahoo-auction",
    sourceItemId: "a123",
    sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/a123",
    title: "ENKEI RPF1 18インチ ホイール",
    priceLabel: "80,000円",
    priceYen: 80000,
    buyNowYen: null,
    bidCount: 3,
    condition: "目立った傷や汚れなし",
    shipping: "送料無料",
    prefecture: "石川県",
    seller: "wheel_shop_jp",
    category: "自動車、オートバイ > タイヤ、ホイール",
    endTime: "2026-12-04T06:00:00.000Z",
    endTimeLabel: "12月4日 15:00",
    description: "",
    availability: "live",
    savedAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
    photos: [],
    coverIndex: 0,
    favorite: true,
    ...overrides,
  };
}

test("normalizeNotifySettings normalizes settings safely", () => {
  const s = normalizeNotifySettings({ minDropYen: -100, remindEndingHours: 12, quietStartHour: 22, quietEndHour: 7 });
  assert.equal(s.enabled, true);
  assert.equal(s.minDropYen, 0);
  assert.equal(s.remindEndingHours, 0);
  assert.equal(s.quietStartHour, 22);
  assert.equal(s.quietEndHour, 7);
});

test("isInQuietHours evaluates JST quiet hours across midnight and daytime", () => {
  const nightJst = new Date("2026-12-03T14:30:00.000Z"); // 23:30 JST
  const noonJst = new Date("2026-12-03T03:00:00.000Z"); // 12:00 JST
  assert.equal(isInQuietHours(nightJst, { quietStartHour: 22, quietEndHour: 7 }), true);
  assert.equal(isInQuietHours(noonJst, { quietStartHour: 22, quietEndHour: 7 }), false);
  assert.equal(isInQuietHours(noonJst, { quietStartHour: 9, quietEndHour: 17 }), true);
  assert.equal(isInQuietHours(nightJst, { quietStartHour: null, quietEndHour: null }), false);
});

test("filterEventsForSettings filters drops by minDropYen and ending_soon by remindEndingHours", () => {
  const events: NotifyEvent[] = [
    { kind: "drop", listingId: "1", name: "小幅値下げ", fromPrice: "10,000円", toPrice: "9,500円", deltaText: "500円値下げ", dropYen: 500, at: "2026-12-03T00:00:00Z" },
    { kind: "drop", listingId: "2", name: "大幅値下げ", fromPrice: "10,000円", toPrice: "7,000円", deltaText: "3,000円値下げ", dropYen: 3000, at: "2026-12-03T00:00:00Z" },
    { kind: "ending_soon", listingId: "3", name: "もうすぐ終了", price: "5,000円", endsAtLabel: "あと3時間", at: "2026-12-03T00:00:00Z" },
    { kind: "ended", listingId: "4", name: "終了済み", price: "5,000円", at: "2026-12-03T00:00:00Z" },
  ];
  const filtered = filterEventsForSettings(events, { minDropYen: 1000, remindEndingHours: 0 });
  assert.deepEqual(filtered.map((e) => e.listingId), ["2", "4"]);

  const withRemind = filterEventsForSettings(events, { minDropYen: 1000, remindEndingHours: 24 });
  assert.deepEqual(withRemind.map((e) => e.listingId), ["2", "3", "4"]);
});

test("detectEndingSoonEvent detects favorite live listings within window", () => {
  const rec = makeRecord({ endTime: "2026-12-04T06:00:00.000Z" });
  const nowMs = Date.parse("2026-12-04T02:00:00.000Z"); // 4 hours left
  const ev6 = detectEndingSoonEvent(rec, 6, nowMs);
  assert.equal(ev6?.kind, "ending_soon");

  const farMs = Date.parse("2026-12-02T00:00:00.000Z"); // 54 hours left
  assert.equal(detectEndingSoonEvent(rec, 24, farMs), null);
  assert.equal(detectEndingSoonEvent(makeRecord({ favorite: false }), 24, nowMs), null);
});

test("digestText includes ending_soon section", () => {
  const text = digestText(
    [{ kind: "ending_soon", listingId: "1", name: "ENKEI RPF1", price: "80,000円", endsAtLabel: "12月4日 15:00", at: "2026-12-04T02:00:00Z" }],
    "https://oku-bice.vercel.app",
    new Date("2026-12-04T02:00:00Z"),
  );
  assert.ok(text?.includes("【まもなく終了】1件"));
  assert.ok(text?.includes("終了目安: 12月4日 15:00"));
});

test("watchlist sanitizes input, builds search links, and counts matching saved records", () => {
  const clean = sanitizeWatchInput({ kind: "seller", query: "  wheel_shop_jp ", source: "yahoo-auction" });
  assert.deepEqual(clean, { kind: "seller", query: "wheel_shop_jp", source: "yahoo-auction" });
  const links = buildWatchSearchLinks(clean!);
  assert.equal(links.length, 1);
  assert.equal(links[0].url, "https://auctions.yahoo.co.jp/seller/wheel_shop_jp");

  const allLinks = buildWatchSearchLinks({ kind: "keyword", query: "RPF1", source: "all" });
  assert.equal(allLinks.length, 4);

  const records = [makeRecord(), makeRecord({ id: "rec-2", source: "mercari", title: "Sony α7 IV", seller: "cam_user" })];
  assert.equal(countMatchingRecords({ kind: "keyword", query: "rpf1", source: "all" }, records), 1);
  assert.equal(countMatchingRecords({ kind: "seller", query: "wheel_shop", source: "yahoo-auction" }, records), 1);
  assert.equal(countMatchingRecords({ kind: "seller", query: "wheel_shop", source: "mercari" }, records), 0);
});
