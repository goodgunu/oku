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
