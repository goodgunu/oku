import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAccountKey } from "../lib/account";
import { messageFromClerkXError, X_ALREADY_USED_MESSAGE } from "../lib/clerk-x-errors";
import { resolveClerkAccountKey } from "../lib/current-user";
import { COMPARE_ROWS, bestIds } from "../lib/compare-rows";
import { matchesQuery, sourceCounts } from "../lib/library-filter";
import { buildPriceTimeline, endedPriceHeading, ENDED_STATUS_LABEL, formatDateTimeJst, formatElapsedDays, formatEndedDate, formatRelativeTime, formatRemainingTime, latestCheckedAt } from "../lib/format";
import { buildListingsCsv, buildPrintableHtml } from "../lib/export";
import { applyRefreshResult } from "../lib/daily-check";
import { sortListings } from "../lib/library-sort";
import { buildHistoryEntry, digestText } from "../lib/notify";
import { formatSinceSaveDetail, priceHistoryAfter, priceChange, sinceSave } from "../lib/price-history";
import { publicListingOf } from "../lib/share";
import { lineAccountId } from "../lib/line-oauth";
import { isLineConflict } from "../lib/line-link";
import type { ArchiveRecord } from "../lib/types";

const sampleRecord = (overrides: Partial<ArchiveRecord> = {}): ArchiveRecord => ({
  id: "u1178000001",
  source: "yahoo-auction",
  sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/u1178000001",
  title: "テスト出品",
  priceYen: 15000,
  priceLabel: "15,000円",
  priceKind: "current_bid",
  buyNowYen: 20000,
  bidCount: 3,
  seller: "secret_seller",
  condition: "目立った傷や汚れなし",
  shipping: "送料無料",
  prefecture: "東京都",
  category: "家電",
  endTimeLabel: "10/30 22:00",
  postedAt: null,
  description: "説明テキスト",
  availability: "live",
  detailLevel: "full",
  photos: [{ url: "https://example.com/1.jpg", key: "photos/0.jpg" }],
  savedAt: "2026-10-20T00:00:00.000Z",
  updatedAt: "2026-10-28T00:00:00.000Z",
  memo: "非公開メモ",
  ...overrides,
});

test("normalizeAccountKey supports email and provider keys", () => {
  assert.equal(normalizeAccountKey("  User@Example.com "), "user@example.com");
  assert.equal(normalizeAccountKey("line:U1234567890abcdef"), "line:U1234567890abcdef");
  assert.equal(normalizeAccountKey("clerk:user_abc123"), "clerk:user_abc123");
  assert.equal(normalizeAccountKey("yahoo:y_sub_1"), "yahoo:y_sub_1");
  assert.equal(normalizeAccountKey("invalid"), "");
});

test("lineAccountId formats line:<sub> and isLineConflict allows self-link override", () => {
  assert.equal(lineAccountId("Uabcdef123456"), "line:Uabcdef123456");
  // Self-linked line:<sub> can be linked to user@example.com without conflict
  assert.equal(isLineConflict("line:Uabcdef123456", "user@example.com", "Uabcdef123456"), false);
  // Linked to another email conflicts
  assert.equal(isLineConflict("other@example.com", "user@example.com", "Uabcdef123456"), true);
});

test("resolveClerkAccountKey falls back to clerk:<userId> when email and LINE link are absent", () => {
  const key = resolveClerkAccountKey("user_2xyz987", {
    primaryEmailAddress: null,
    emailAddresses: [],
    externalAccounts: [{ provider: "oauth_x", providerUserId: "x_999" }],
  });
  assert.equal(key, "clerk:user_2xyz987");
});

test("messageFromClerkXError returns Japanese duplicate message for external_account_exists", () => {
  const err = { errors: [{ code: "external_account_exists", message: "Already exists" }] };
  assert.equal(messageFromClerkXError(err, X_ALREADY_USED_MESSAGE), X_ALREADY_USED_MESSAGE);
});

test("priceHistoryAfter tracks changes and priceChange computes delta", () => {
  const initial = sampleRecord({ priceYen: 20000, priceLabel: "20,000円", priceHistory: undefined });
  const h2 = priceHistoryAfter(initial, "18,000円", 18000, "2026-10-28T00:00:00.000Z");
  assert.equal(h2.length, 2);
  const change = priceChange(sampleRecord({ priceYen: 18000, priceLabel: "18,000円", priceHistory: h2 }));
  assert.ok(change);
  assert.equal(change.direction, "down");
  assert.equal(change.deltaYen, -2000);
  assert.equal(change.deltaText, "2,000円値下げ");
  assert.equal(change.sinceSaveLabel, "保存時から 2,000円安い");
  assert.equal(change.sinceSaveDetail, "保存時 20,000円 → いま 18,000円（−2,000円）");

  const h3 = priceHistoryAfter(initial, "22,000円", 22000, "2026-10-29T00:00:00.000Z");
  const up = priceChange(sampleRecord({ priceYen: 22000, priceLabel: "22,000円", priceHistory: h3 }));
  assert.ok(up);
  assert.equal(up.direction, "up");
  assert.equal(up.deltaYen, 2000);
  assert.equal(up.deltaText, "2,000円アップ");
  assert.equal(up.sinceSaveLabel, "保存時から 2,000円高い");
  assert.equal(up.sinceSaveDetail, "保存時 20,000円 → いま 22,000円（+2,000円）");
});

test("sinceSave uses the first saved price and the ended final price", () => {
  const history = [
    { at: "2026-10-20T00:00:00.000Z", priceLabel: "15,000円", priceYen: 15000 },
    { at: "2026-10-28T00:00:00.000Z", priceLabel: "13,000円", priceYen: 13000 },
  ];
  const ended = sampleRecord({
    availability: "ended",
    priceYen: 13000,
    priceLabel: "13,000円",
    finalPriceYen: 12000,
    finalPriceLabel: "12,000円",
    priceHistory: history,
    bidCount: 3,
    source: "yahoo-auction",
  });
  const saved = sinceSave(ended);
  assert.ok(saved);
  assert.equal(saved.firstYen, 15000);
  assert.equal(saved.lastYen, 12000);
  assert.equal(saved.deltaYen, -3000);
  assert.equal(saved.latestHeading, "落札価格");
  assert.equal(formatSinceSaveDetail(saved), "保存時 15,000円 → 落札価格 12,000円（−3,000円）");
  const change = priceChange(ended);
  assert.ok(change);
  assert.equal(change.sinceSaveLabel, "保存時から 3,000円安い");

  const same = sinceSave(sampleRecord({
    priceYen: 15000,
    priceLabel: "15,000円",
    priceHistory: [{ at: "2026-10-20T00:00:00.000Z", priceLabel: "15,000円", priceYen: 15000 }],
  }));
  assert.ok(same);
  assert.equal(same.deltaYen, 0);
  assert.equal(priceChange(sampleRecord({
    priceYen: 15000,
    priceLabel: "15,000円",
    priceHistory: [{ at: "2026-10-20T00:00:00.000Z", priceLabel: "15,000円", priceYen: 15000 }],
  })), null);
});

test("digestText formats おくからのお知らせ", () => {
  const msg = digestText(
    [
      {
        kind: "drop",
        listingId: "u1",
        name: "カメラレンズ",
        fromPrice: "20,000円",
        toPrice: "18,000円",
        deltaText: "2,000円値下げ",
        at: "2026-10-28T00:00:00.000Z",
      },
      {
        kind: "ended",
        listingId: "u2",
        name: "三脚",
        price: "5,000円",
        at: "2026-10-28T00:00:00.000Z",
      },
    ],
    "https://oku-bice.vercel.app",
    new Date("2026-10-28T09:00:00+09:00"),
  );
  assert.ok(msg);
  assert.ok(msg.includes("おくからのお知らせ（10月28日）"));
  assert.ok(msg.includes("【値下げ】1件"));
  assert.ok(msg.includes("【終了】1件"));
});

test("COMPARE_ROWS bestIds highlights cheapest listing", () => {
  const r1 = sampleRecord({ id: "u1", priceYen: 15000 });
  const r2 = sampleRecord({ id: "u2", priceYen: 12000 });
  const priceRow = COMPARE_ROWS.find((r) => r.label === "価格")!;
  const best = bestIds([r1, r2], priceRow);
  assert.deepEqual([...best], ["u2"]);
});

test("sourceCounts and sortListings work with favorites and price", () => {
  const r1 = sampleRecord({ id: "u1", priceYen: 15000, favorite: false });
  const r2 = sampleRecord({ id: "u2", priceYen: 12000, favorite: true, title: "特別カメラ" });
  assert.equal(matchesQuery(r2, "特別"), true);
  const counts = sourceCounts([r1, r2], "all", "", true);
  assert.equal(counts.all, 1);

  const sorted = sortListings([r1, r2], { key: "price", dir: "asc" });
  assert.deepEqual(sorted.map((r) => r.id), ["u2", "u1"]);
});

test("publicListingOf omits private memo and seller", () => {
  const pub = publicListingOf(sampleRecord());
  assert.equal(pub.name, "テスト出品");
  assert.equal("memo" in pub, false);
  assert.equal("seller" in pub, false);
});

test("formatRemainingTime, endedPriceHeading, and ending-asc sort work", () => {
  const now = Date.parse("2026-11-26T12:00:00.000Z");
  assert.deepEqual(formatRemainingTime("2026-11-26T12:45:00.000Z", now), { label: "あと45分", urgent: true });
  assert.deepEqual(formatRemainingTime("2026-11-26T15:30:00.000Z", now), { label: "あと3時間", urgent: true });
  assert.deepEqual(formatRemainingTime("2026-11-28T15:00:00.000Z", now), { label: "あと2日", urgent: false });
  assert.equal(formatRemainingTime("2026-11-26T11:00:00.000Z", now), null);

  assert.equal(endedPriceHeading({ source: "yahoo-auction", bidCount: 3 }), "落札価格");
  assert.equal(endedPriceHeading({ source: "yahoo-auction", bidCount: 0 }), "最終価格");
  assert.equal(endedPriceHeading({ source: "mercari", bidCount: null }), "最終価格");

  const soon = sampleRecord({ id: "soon", availability: "live", endTime: "2026-11-26T13:00:00.000Z" });
  const later = sampleRecord({ id: "later", availability: "live", endTime: "2026-11-27T13:00:00.000Z" });
  const ended = sampleRecord({ id: "ended", availability: "ended", endTime: "2026-11-26T12:30:00.000Z" });
  const noEnd = sampleRecord({ id: "noEnd", availability: "live", endTime: "" });
  const ordered = sortListings([ended, later, noEnd, soon], { key: "ending", dir: "asc" }, now);
  assert.deepEqual(
    ordered.map((x) => x.id),
    ["soon", "later", "ended", "noEnd"],
  );
});

test("changed-desc sort puts price-changed and ended items first", () => {
  const unchanged = sampleRecord({
    id: "unchanged",
    availability: "live",
    updatedAt: "2026-11-26T10:00:00.000Z",
    priceHistory: [{ at: "2026-11-25T00:00:00.000Z", priceLabel: "15,000円", priceYen: 15000 }],
  });
  const dropped = sampleRecord({
    id: "dropped",
    availability: "live",
    updatedAt: "2026-11-26T08:00:00.000Z",
    priceHistory: [
      { at: "2026-11-25T00:00:00.000Z", priceLabel: "15,000円", priceYen: 15000 },
      { at: "2026-11-26T08:00:00.000Z", priceLabel: "13,000円", priceYen: 13000 },
    ],
  });
  const ended = sampleRecord({
    id: "ended",
    availability: "ended",
    updatedAt: "2026-11-26T09:00:00.000Z",
  });
  const ordered = sortListings([unchanged, dropped, ended], { key: "changed", dir: "desc" });
  assert.deepEqual(
    ordered.map((x) => x.id),
    ["ended", "dropped", "unchanged"],
  );
});

test("formatElapsedDays distinguishes postedAt vs savedAt and formatEndedDate falls back to endedAt", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const fromPosted = formatElapsedDays("2026-11-30T10:00:00Z", "2026-12-02T10:00:00Z", now);
  assert.deepEqual(fromPosted, { label: "掲載から3日", basis: "posted" });

  const fromSaved = formatElapsedDays(undefined, "2026-12-01T10:00:00Z", now);
  assert.deepEqual(fromSaved, { label: "保存から2日", basis: "saved" });

  assert.equal(formatEndedDate({ endTimeLabel: "12月2日 21:00" }), "12月2日 21:00");
  assert.equal(formatEndedDate({ endedAt: "2026-12-03T01:00:00Z" }), "12/3");
});

test("applyRefreshResult records finalPrice and endedAt automatically when ended", () => {
  const before = sampleRecord({ availability: "live", priceYen: 86000, priceLabel: "86,000円", endTime: "", endTimeLabel: "" });
  const after = applyRefreshResult(
    before,
    {
      id: before.id,
      source: "yahoo-auction",
      priceKind: "current_bid",
      detailLevel: "full",
      sourceUrl: before.sourceUrl,
      title: before.title,
      priceYen: 91000,
      priceLabel: "91,000円",
      bidCount: 5,
      seller: "seller",
      sellerId: "seller1",
      endTime: "2026-12-03T05:00:00Z",
      endTimeLabel: "12月3日 14:00",
      condition: "",
      prefecture: "",
      shipping: "",
      description: "",
      buyNowYen: null,
      photos: [],
      availability: "ended",
    },
    "2026-12-03T06:00:00Z",
  );
  assert.equal(after.availability, "ended");
  assert.equal(after.finalPriceYen, 91000);
  assert.equal(after.finalPriceLabel, "91,000円");
  assert.equal(after.endedAt, "2026-12-03T05:00:00Z");
});

test("buildPriceTimeline builds chronological steps and summary for ended drop", () => {
  const rec = sampleRecord({
    postedAt: "2026-10-18T00:00:00.000Z",
    savedAt: "2026-10-20T00:00:00.000Z",
    availability: "ended",
    priceYen: 12000,
    priceLabel: "12,000円",
    finalPriceYen: 12000,
    finalPriceLabel: "12,000円",
    endedAt: "2026-10-30T13:00:00.000Z",
    bidCount: 5,
    priceHistory: [
      { at: "2026-10-20T00:00:00.000Z", priceLabel: "15,000円", priceYen: 15000 },
      { at: "2026-10-25T00:00:00.000Z", priceLabel: "12,000円", priceYen: 12000 },
    ],
  });
  const tl = buildPriceTimeline(rec);
  assert.equal(tl.isEnded, true);
  assert.equal(tl.diffYen, -3000);
  assert.equal(tl.summaryText, "保存時 15,000円 → 落札価格 12,000円（-3,000円）");
  assert.deepEqual(
    tl.steps.map((s) => s.kind),
    ["posted", "saved", "drop", "ended"],
  );
  assert.equal(tl.steps[2].deltaLabel, "3,000円値下げ");
  assert.equal(tl.steps[3].deltaLabel, "保存時から 3,000円ダウン");
});

test("latestCheckedAt and buildHistoryEntry track crawl and notify logs", () => {
  const res = latestCheckedAt([
    { lastCheckedAt: "2026-12-01T00:00:00.000Z" },
    { lastCheckedAt: "2026-12-03T06:00:00.000Z" },
    { lastCheckedAt: undefined },
  ]);
  assert.equal(res.checkedCount, 2);
  assert.equal(res.lastCheckedAt, "2026-12-03T06:00:00.000Z");
  assert.ok(formatDateTimeJst(res.lastCheckedAt)?.includes("15:00"));

  const entry = buildHistoryEntry(
    [
      {
        kind: "drop",
        listingId: "u1",
        name: "レンズ",
        fromPrice: "20,000円",
        toPrice: "18,000円",
        deltaText: "2,000円値下げ",
        at: "2026-12-03T06:00:00.000Z",
      },
      {
        kind: "ended",
        listingId: "u2",
        name: "カメラ",
        price: "35,000円",
        at: "2026-12-03T06:00:00.000Z",
      },
    ],
    "2026-12-03",
    "sent",
    "2026-12-03T06:05:00.000Z",
  );
  assert.equal(entry.dropCount, 1);
  assert.equal(entry.endedCount, 1);
  assert.equal(entry.status, "sent");
  assert.equal(entry.items.length, 2);
});

test("buildListingsCsv and buildPrintableHtml export saved listings safely", () => {
  const rec = sampleRecord({
    title: "テスト, \"引用\" <script>",
    availability: "ended",
    finalPriceYen: 14000,
    finalPriceLabel: "14,000円",
    memo: "要確認",
  });
  const csv = buildListingsCsv([rec]);
  assert.ok(csv.startsWith("\uFEFFID,サイト,状態,タイトル"));
  assert.ok(csv.includes("\"テスト, \"\"引用\"\" <script>\""));
  assert.ok(csv.includes("14,000円"));
  assert.ok(csv.split("\r\n")[0].includes("メモ,タグ,元URL"));
  const tagged = buildListingsCsv([{ ...rec, tags: ["本命", "保留"] }]);
  assert.ok(tagged.includes("本命 / 保留"));
  assert.ok(!csv.includes("本命"));

  const html = buildPrintableHtml([rec], "2026-12-03T06:00:00.000Z");
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("印刷 / PDFとして保存"));
  assert.ok(html.includes("要確認"));
  assert.ok(!html.includes("タグ："));
  const taggedHtml = buildPrintableHtml([{ ...rec, tags: ["本命", "保留"] }], "2026-12-03T06:00:00.000Z");
  assert.ok(taggedHtml.includes("タグ：#本命 #保留"));
});

test("formatRelativeTime prefers relative labels and keeps exact JST in exact", () => {
  const now = Date.parse("2026-12-07T01:00:00.000Z"); // 10:00 JST
  const hourAgo = formatRelativeTime("2026-12-07T00:00:00.000Z", now);
  assert.equal(hourAgo?.label, "1時間前");
  assert.equal(hourAgo?.exact, "2026年12月7日 09:00（日本時間）");
  const daysAgo = formatRelativeTime("2026-12-04T01:00:00.000Z", now);
  assert.equal(daysAgo?.label, "3日前");
  const justNow = formatRelativeTime("2026-12-07T00:59:30.000Z", now);
  assert.equal(justNow?.label, "たった今");
  assert.equal(ENDED_STATUS_LABEL, "掲載終了（記録は残っています）");
});
