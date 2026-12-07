import { test } from "node:test";
import assert from "node:assert/strict";
import { isNearBottom, TOTOP_HIDE_NEAR_BOTTOM } from "../components/back-to-top-guard";

test("一番下付近では隠す、途中では隠さない", () => {
  assert.equal(isNearBottom(0, 800, 3000), false);
  assert.equal(isNearBottom(3000 - 800 - TOTOP_HIDE_NEAR_BOTTOM, 800, 3000), true);
  assert.equal(isNearBottom(3000 - 800 - TOTOP_HIDE_NEAR_BOTTOM - 1, 800, 3000), false);
  assert.equal(isNearBottom(2200, 800, 3000), true);
});
