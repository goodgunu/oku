import assert from "node:assert/strict";
import { test } from "node:test";
import {
  digestText,
  enrichNotifyEvents,
  filterEventsForSettings,
  isMondayInTokyo,
  nextStepLine,
  recapLines,
  weeklyRecap,
  type NotifyEvent,
} from "../lib/notify";
import { effectiveMinDropYen, sanitizeNotifyMinDropYen } from "../lib/notify-threshold";
import type { ArchiveRecord } from "../lib/types";

function rec(extra: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "a1",
    source: "yahoo-auction",
    priceKind: "current_bid",
    detailLevel: "full",
    sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/x1",
    savedAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    availability: "live",
    title: "ニコン Z6",
    priceYen: 100000,
    priceLabel: "100,000円",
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
    favorite: true,
    ...extra,
  };
}

const drop: NotifyEvent = {
  kind: "drop",
  listingId: "a1",
  name: "ニコン Z6",
  fromPrice: "100,000円",
  toPrice: "97,000円",
  deltaText: "3,000円値下げ",
  dropYen: 3000,
  at: "2026-12-07T00:00:00Z",
};

test("出品ごとの値下げ条件は共通設定より優先する", () => {
  assert.equal(sanitizeNotifyMinDropYen(null), undefined);
  assert.equal(sanitizeNotifyMinDropYen(1000), 1000);
  assert.equal(effectiveMinDropYen(undefined, { minDropYen: 500 }), 500);
  assert.equal(effectiveMinDropYen(0, { minDropYen: 500 }), 0);
  const events: NotifyEvent[] = [
    { ...drop, listingId: "small", dropYen: 800, deltaText: "800円値下げ", minDropYen: 500 },
    { ...drop, listingId: "big-global", dropYen: 3000, deltaText: "3,000円値下げ" },
    { ...drop, listingId: "blocked", dropYen: 2000, deltaText: "2,000円値下げ", minDropYen: 5000 },
  ];
  const filtered = filterEventsForSettings(events, { minDropYen: 1000, remindEndingHours: 0 });
  assert.deepEqual(filtered.map((e) => e.listingId), ["small", "big-global"]);
});

test("通知の各出品に次の一手を書く", () => {
  assert.equal(nextStepLine(drop), "次は：入札上限と比べてみよう");
  assert.equal(nextStepLine({ ...drop, bidLimitYen: 12000 }), "次は：入札上限（12,000円）と比べてみよう");
  assert.equal(
    nextStepLine({ kind: "ending_soon", listingId: "a", name: "n", price: "1円", endsAtLabel: "今日 21:00", at: "t" }),
    "次は：終了時刻を確認しよう",
  );
  assert.equal(
    nextStepLine({ kind: "ended", listingId: "a", name: "n", price: "1円", similarUrl: "https://example.com/s", at: "t" }),
    "次は：似た出品を探そう https://example.com/s",
  );
  const text = digestText([drop], "https://oku-bice.vercel.app", new Date("2026-12-07T00:00:00Z"));
  assert.ok(text?.includes("次は：入札上限と比べてみよう"));
  assert.ok(text?.includes("【値下げ】1件"));
});

test("月曜の1通の最後に先週のまとめを足す（まとめだけの通知にはしない）", () => {
  const monday = new Date("2026-12-07T00:00:00+09:00"); // 月曜日
  const sunday = new Date("2026-12-06T00:00:00+09:00");
  assert.equal(isMondayInTokyo(monday), true);
  assert.equal(isMondayInTokyo(sunday), false);

  const recap = weeklyRecap(
    [
      rec({
        priceHistory: [
          { at: "2026-11-20T00:00:00Z", priceLabel: "10,000円", priceYen: 10000 },
          { at: "2026-12-05T00:00:00Z", priceLabel: "7,000円", priceYen: 7000 },
        ],
      }),
      rec({
        id: "ended1",
        availability: "ended",
        endedAt: "2026-12-06T00:00:00Z",
        favorite: true,
      }),
      rec({
        id: "small",
        notifyMinDropYen: 5000,
        priceHistory: [
          { at: "2026-12-04T00:00:00Z", priceLabel: "10,000円", priceYen: 10000 },
          { at: "2026-12-05T00:00:00Z", priceLabel: "8,000円", priceYen: 8000 }, // 2000円は閾値未満
          { at: "2026-12-06T00:00:00Z", priceLabel: "6,500円", priceYen: 6500 }, // 1500円も未満。足し合わせない
        ],
      }),
    ],
    { minDropYen: 0 },
    monday,
  );
  assert.equal(recap.dropCount, 1);
  assert.equal(recap.dropYen, 3000);
  assert.equal(recap.endedCount, 1);
  const lines = recapLines(recap).join("\n");
  assert.ok(lines.includes("【先週のまとめ】"));
  assert.ok(lines.includes("値下げ 1件・合計3,000円"));
  assert.ok(lines.includes("終了 1件"));

  const withRecap = digestText([drop], "https://oku-bice.vercel.app", monday, recap);
  assert.ok(withRecap?.includes("【先週のまとめ】"));
  assert.equal(digestText([], "https://oku-bice.vercel.app", monday, recap), null);
});

test("待ち行列の値下げイベントに出品ごとの条件と入札上限を乗せる", () => {
  const [ev] = enrichNotifyEvents(rec({ notifyMinDropYen: 1000, bidLimitYen: 90000, favorite: true }), [drop]);
  assert.equal(ev.kind, "drop");
  if (ev.kind === "drop") {
    assert.equal(ev.minDropYen, 1000);
    assert.equal(ev.bidLimitYen, 90000);
  }
});
