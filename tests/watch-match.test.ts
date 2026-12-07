import assert from "node:assert/strict";
import { test } from "node:test";
import { countMatchingRecords, matchingRuleQueries, recordMatchesRule } from "../lib/watchlist-shared";

const rule = (kind: "keyword" | "seller", query: string, source: "all" | "mercari" | "yahoo-auction" = "all") => ({
  kind,
  query,
  source,
});
const rec = { title: "ＲＰＦ１ 18インチ ホイール 4本", seller: "taro_shop", sellerId: "u123", category: "ホイール", source: "yahoo-auction" as const };

test("キーワード：空白で区切った言葉がどれも含まれれば一致（順番は問わない・全角半角もそろえる）", () => {
  assert.equal(recordMatchesRule(rule("keyword", "rpf1 18インチ"), rec), true);
  assert.equal(recordMatchesRule(rule("keyword", "ホイール RPF1"), rec), true);
  assert.equal(recordMatchesRule(rule("keyword", "RPF1 19インチ"), rec), false);
  assert.equal(recordMatchesRule(rule("keyword", "   "), rec), false);
});

test("出品者：名前でもIDでも一致。サイトの指定も見る（古いデータはヤフオク扱い）", () => {
  assert.equal(recordMatchesRule(rule("seller", "taro"), rec), true);
  assert.equal(recordMatchesRule(rule("seller", "u123"), rec), true);
  assert.equal(recordMatchesRule(rule("seller", "taro", "mercari"), rec), false);
  assert.equal(recordMatchesRule(rule("keyword", "RPF1", "yahoo-auction"), { ...rec, source: undefined as never }), true);
});

test("一致した条件の一覧と件数", () => {
  const rules = [rule("keyword", "RPF1"), rule("seller", "taro"), rule("keyword", "ノート")];
  assert.deepEqual(matchingRuleQueries(rules, rec), ["RPF1", "taro"]);
  assert.equal(countMatchingRecords(rules[0], [rec, { ...rec, title: "別のもの", category: "", seller: "x", sellerId: "" }]), 1);
});
