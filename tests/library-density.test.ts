import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDensity } from "../lib/library-density";

test("parseDensity defaults to comfortable and only accepts compact as the other value", () => {
  assert.equal(parseDensity(null), "comfortable");
  assert.equal(parseDensity(""), "comfortable");
  assert.equal(parseDensity("compact"), "compact");
  assert.equal(parseDensity("wide"), "comfortable");
});
