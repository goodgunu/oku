import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONDITION_RANK_LABELS,
  effectiveConditionRank,
  inferConditionRank,
  parseConditionRank,
} from "../lib/condition-rank";

test("inferConditionRank maps Yahoo and Mercari condition phrases to the six ranks", () => {
  assert.equal(inferConditionRank("新品、未使用"), "new");
  assert.equal(inferConditionRank("新品"), "new");
  assert.equal(inferConditionRank("未使用"), "new");
  assert.equal(inferConditionRank("未開封"), "new");
  assert.equal(inferConditionRank("未使用に近い"), "like_new");
  assert.equal(inferConditionRank("新品に近いです"), "like_new");
  assert.equal(inferConditionRank("目立った傷や汚れなし"), "no_visible_damage");
  assert.equal(inferConditionRank("美品"), "no_visible_damage");
  assert.equal(inferConditionRank("やや傷や汚れあり"), "some_damage");
  assert.equal(inferConditionRank("傷や汚れあり"), "damaged");
  assert.equal(inferConditionRank("ジャンク"), "junk");
  assert.equal(inferConditionRank("全体的に状態が悪い"), "junk");
  assert.equal(inferConditionRank(""), null);
  assert.equal(inferConditionRank("東京都から発送"), null);
});

test("effectiveConditionRank prefers a user-set rank over the inferred one", () => {
  assert.equal(effectiveConditionRank({ condition: "新品、未使用" }), "new");
  assert.equal(effectiveConditionRank({ condition: "新品、未使用", conditionRank: "like_new" }), "like_new");
  assert.equal(effectiveConditionRank({ condition: "" }), null);
  assert.equal(parseConditionRank(""), null);
  assert.equal(parseConditionRank("junk"), "junk");
  assert.equal(parseConditionRank("unknown"), "invalid");
  assert.equal(CONDITION_RANK_LABELS.no_visible_damage, "目立つ傷なし");
});
