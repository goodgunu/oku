import assert from "node:assert/strict";
import { test } from "node:test";
import { detectEvents, digestText, eventsToQueue, filterEventsForSettings, nextStepLine } from "../lib/notify";
import { compareTargetPrice, crossedTargetPrice, parseTargetPriceYen } from "../lib/target-price";
import type { ArchiveRecord } from "../lib/types";

function record(overrides: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "u1",
    source: "yahoo-auction",
    sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/u1",
    title: "テスト出品",
    priceYen: 10000,
    priceLabel: "10,000円",
    priceKind: "current_bid",
    buyNowYen: null,
    bidCount: 1,
    seller: "s",
    sellerId: "s",
    condition: "",
    shipping: "",
    prefecture: "",
    category: "",
    endTime: "",
    endTimeLabel: "",
    postedAt: null,
    description: "",
    availability: "live",
    detailLevel: "full",
    photos: [],
    savedAt: "2026-10-20T00:00:00.000Z",
    updatedAt: "2026-10-28T00:00:00.000Z",
    memo: "",
    favorite: true,
    targetPriceYen: 8000,
    ...overrides,
  };
}

test("parseTargetPriceYen accepts yen integers and clears blanks", () => {
  assert.equal(parseTargetPriceYen("8,000円"), 8000);
  assert.equal(parseTargetPriceYen(""), null);
  assert.equal(parseTargetPriceYen("abc"), "invalid");
});

test("compareTargetPrice labels waiting and reached states", () => {
  assert.equal(compareTargetPrice(10000, 8000)?.status, "waiting");
  assert.equal(compareTargetPrice(10000, 8000)?.label, "目標まであと 2,000円");
  assert.equal(compareTargetPrice(8000, 8000)?.status, "reached");
  assert.equal(compareTargetPrice(7500, 8000)?.label, "目標より 500円 安いです");
  assert.equal(compareTargetPrice(null, 8000)?.status, "no_price");
  assert.equal(compareTargetPrice(8000, null), null);
});

test("crossedTargetPrice is true only when the price moves from above the target to at or below it", () => {
  assert.equal(crossedTargetPrice({ priceYen: 10000, targetPriceYen: 8000 }, { priceYen: 8000, targetPriceYen: 8000 }), true);
  assert.equal(crossedTargetPrice({ priceYen: 10000, targetPriceYen: 8000 }, { priceYen: 7900, targetPriceYen: 8000 }), true);
  assert.equal(crossedTargetPrice({ priceYen: 8000, targetPriceYen: 8000 }, { priceYen: 7900, targetPriceYen: 8000 }), false);
  assert.equal(crossedTargetPrice({ priceYen: 10000, targetPriceYen: 8000 }, { priceYen: 9000, targetPriceYen: 8000 }), false);
  assert.equal(crossedTargetPrice({ priceYen: 7000, targetPriceYen: 8000 }, { priceYen: 7000, targetPriceYen: 8000 }), false);
  assert.equal(crossedTargetPrice({ priceYen: null, targetPriceYen: 8000 }, { priceYen: 7000, targetPriceYen: 8000 }), false);
});

test("detectEvents adds a target event alongside a small drop, and filter keeps the target even when the drop is below the threshold", () => {
  const before = record({ priceYen: 8500, priceLabel: "8,500円" });
  const after = record({ priceYen: 8000, priceLabel: "8,000円" });
  const events = detectEvents(before, after, "2026-12-07T22:00:00.000Z");
  assert.equal(events.some((ev) => ev.kind === "drop"), true);
  assert.equal(events.some((ev) => ev.kind === "target"), true);
  const filtered = filterEventsForSettings(events, { minDropYen: 3000, remindEndingHours: 0 });
  assert.deepEqual(filtered.map((ev) => ev.kind), ["target"]);
  const text = digestText(filtered, "https://oku.example");
  assert.ok(text);
  assert.ok(text!.includes("【値下げ待ち】1件"));
  assert.ok(text!.includes("目標の8,000円に届きました"));
  assert.ok(text!.includes(nextStepLine(filtered[0])));
  // 同じ朝の1通に載るだけで、別の通知文は作らない
  assert.equal(text!.startsWith("おくからのお知らせ"), true);
  assert.equal((text!.match(/おくからのお知らせ/g) || []).length, 1);
});

test("eventsToQueue only queues target hits for favorites, and a large drop folds the target into the same 値下げ section", () => {
  const before = record({ priceYen: 12000, priceLabel: "12,000円" });
  const after = record({ priceYen: 8000, priceLabel: "8,000円" });
  const queued = eventsToQueue(before, after, "2026-12-07T22:00:00.000Z");
  assert.equal(queued.filter((ev) => ev.kind === "drop").length, 1);
  assert.equal(queued.filter((ev) => ev.kind === "target").length, 1);
  const text = digestText(queued, "https://oku.example");
  assert.ok(text!.includes("【値下げ】1件"));
  assert.ok(text!.includes("目標の8,000円に届きました"));
  assert.equal(text!.includes("【値下げ待ち】"), false);

  const notFav = eventsToQueue(
    { ...before, favorite: false },
    { ...after, favorite: false },
    "2026-12-07T22:00:00.000Z",
  );
  assert.deepEqual(notFav, []);
});
