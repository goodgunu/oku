import assert from "node:assert/strict";
import { test } from "node:test";
import { similarSearchQuery, similarSearchUrl, titleTokens } from "../lib/similar";

test("宣伝文句や括弧を外して、意味のある言葉だけ残す", () => {
  assert.deepEqual(titleTokens("【送料無料】美品 日産 GT-R R35 フロントリップ ★即決★"), [
    "日産",
    "GT-R",
    "R35",
    "フロントリップ",
  ]);
});

test("全角英数はそろえ、重複と1文字・短い数字は外す", () => {
  assert.deepEqual(titleTokens("ＲＥＣＡＲＯ recaro シート 1 脚 SR-7"), ["RECARO", "シート", "SR-7"]);
});

test("検索語は先頭の4語まで", () => {
  assert.equal(similarSearchQuery("ニコン Z6 ボディ 24-70 レンズ キット 中古"), "ニコン Z6 ボディ 24-70");
  assert.equal(similarSearchQuery("【美品】【送料無料】"), "");
});

test("サイトごとの検索URLを作る（サイトの検索ページへ飛ぶだけ）", () => {
  const y = similarSearchUrl({ title: "日産 GT-R R35", source: "yahoo-auction" })!;
  assert.ok(y.startsWith("https://auctions.yahoo.co.jp/search/search?p="));
  assert.ok(y.includes(encodeURIComponent("日産 GT-R R35")));
  assert.ok(similarSearchUrl({ title: "iPhone 15", source: "mercari" })!.startsWith("https://jp.mercari.com/search?keyword="));
  assert.ok(similarSearchUrl({ title: "iPhone 15", source: "paypay" })!.startsWith("https://paypayfleamarket.yahoo.co.jp/search/"));
  assert.ok(similarSearchUrl({ title: "冷蔵庫 シャープ", source: "jmty" })!.startsWith("https://jmty.jp/all/sale?keyword="));
  assert.equal(similarSearchUrl({ title: "【美品】", source: "jmty" }), null);
});

import { isSimilarListing, marketEstimate } from "../lib/similar";

const NOW = Date.parse("2026-12-07T00:00:00Z");
function rec(id: string, title: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    title,
    category: "",
    availability: "ended" as const,
    endTime: "",
    finalPriceYen: null as number | null,
    priceYen: null as number | null,
    ...extra,
  };
}

test("似ているかの判定：言葉2つ以上、またはカテゴリ同じで1つ以上", () => {
  assert.equal(isSimilarListing({ title: "日産 GT-R R35 リップ" }, { title: "R35 GT-R バンパー" }), true);
  assert.equal(isSimilarListing({ title: "日産 GT-R" }, { title: "日産 ノート" }), false);
  assert.equal(
    isSimilarListing({ title: "日産 GT-R", category: "車パーツ" }, { title: "日産 ノート", category: "車パーツ" }),
    true,
  );
});

test("相場の目安：自分以外の終了済み・似た出品の中央値と幅", () => {
  const target = { id: "a1", title: "ニコン Z6 ボディ", category: "" };
  const records = [
    rec("a1", "ニコン Z6 ボディ", { finalPriceYen: 999999 }), // 自分自身は除く
    rec("b1", "ニコン Z6 ボディのみ", { finalPriceYen: 100000 }),
    rec("b2", "【美品】ニコン Z6 レンズ", { finalPriceYen: 120000 }),
    rec("b3", "Nikon ニコン Z6", { priceYen: 90000 }), // 落札額なし→現在価格
    rec("b4", "ニコン Z6 ボディ", { availability: "live", finalPriceYen: 1 }), // 出品中は除く
    rec("b5", "キヤノン R6", { finalPriceYen: 150000 }), // 似ていない
    rec("b6", "ニコン Z6 ボディ", { finalPriceYen: null, priceYen: null }), // 価格なし
  ];
  assert.deepEqual(marketEstimate(target, records, NOW), { medianYen: 100000, minYen: 90000, maxYen: 120000, count: 3 });
});

test("偶数件は真ん中2つの平均。終了時刻が過ぎたものも終了扱い", () => {
  const target = { id: "x", title: "iPhone 15 Pro 256GB", category: "" };
  const records = [
    rec("1", "iPhone 15 Pro 128GB", { finalPriceYen: 100 }),
    rec("2", "iPhone 15 Pro Max", { finalPriceYen: 200 }),
    rec("3", "iPhone 15 Pro", { availability: "unknown", endTime: "2026-12-01T00:00:00Z", priceYen: 301 }),
    rec("4", "iPhone 15 Pro ケース", { finalPriceYen: 400 }),
  ];
  assert.equal(marketEstimate(target, records, NOW)?.medianYen, 251);
});

test("3件に満たないときは出さない", () => {
  const target = { id: "x", title: "iPhone 15 Pro", category: "" };
  assert.equal(marketEstimate(target, [rec("1", "iPhone 15 Pro", { finalPriceYen: 1 }), rec("2", "iPhone 15 Pro", { finalPriceYen: 2 })], NOW), null);
});

import { formatRemainingTime } from "../lib/format";

test("残り時間：24時間未満は赤め（urgent）、それ以上は通常。終了時刻なし・過ぎたものは出さない", () => {
  const now = Date.parse("2026-12-07T00:00:00Z");
  const at = (ms: number) => new Date(now + ms).toISOString();
  assert.deepEqual(formatRemainingTime(at(30 * 1000), now), { label: "あと1分", urgent: true });
  assert.deepEqual(formatRemainingTime(at(59 * 60_000), now), { label: "あと59分", urgent: true });
  assert.deepEqual(formatRemainingTime(at(5 * 3_600_000 + 1000), now), { label: "あと5時間", urgent: true });
  assert.deepEqual(formatRemainingTime(at(23 * 3_600_000 + 59 * 60_000), now), { label: "あと23時間", urgent: true });
  assert.deepEqual(formatRemainingTime(at(24 * 3_600_000), now), { label: "あと1日", urgent: false });
  assert.deepEqual(formatRemainingTime(at(50 * 3_600_000), now), { label: "あと2日", urgent: false });
  assert.equal(formatRemainingTime("", now), null);
  assert.equal(formatRemainingTime("bad", now), null);
  assert.equal(formatRemainingTime(at(-1000), now), null);
});

import { alternativeCandidates } from "../lib/similar";

test("代わりの候補：自分の保存分の出品中だけを、近い言葉が多い順・安い順で出す", () => {
  const target = { id: "gone", title: "ニコン Z6 ボディ", category: "" };
  const records = [
    { id: "gone", title: "ニコン Z6 ボディ", category: "", availability: "ended" as const, priceYen: 1, priceLabel: "1円", source: "mercari" as const },
    { id: "ended-sib", title: "ニコン Z6 ボディ 別件", category: "", availability: "ended" as const, priceYen: 80000, priceLabel: "80,000円", source: "mercari" as const },
    { id: "far", title: "キヤノン R6", category: "", availability: "live" as const, priceYen: 10000, priceLabel: "10,000円", source: "mercari" as const },
    { id: "live-cheap", title: "ニコン Z6 ボディ 中古", category: "", availability: "live" as const, priceYen: 90000, priceLabel: "90,000円", source: "yahoo-auction" as const },
    { id: "live-dear", title: "ニコン Z6 ボディ 美品", category: "", availability: "live" as const, priceYen: 110000, priceLabel: "110,000円", source: "mercari" as const },
    { id: "live-more", title: "ニコン Z6 ボディ レンズ キット", category: "", availability: "live" as const, priceYen: 95000, priceLabel: "95,000円", source: "paypay" as const },
  ];
  const found = alternativeCandidates(target, records);
  assert.deepEqual(found.map((item) => item.id), ["live-cheap", "live-more", "live-dear"]);
  assert.equal(alternativeCandidates(target, records.filter((item) => item.id === "far")).length, 0);
});
