import assert from "node:assert/strict";
import { test } from "node:test";
import { neighbors, parseLibraryNavIds, resolveNavIds } from "../lib/library-nav";

test("前後の出品：今の位置から前と次を返す。端では片方が無い", () => {
  assert.equal(neighbors(["a", "b", "c"], "missing"), null);
  assert.deepEqual(neighbors(["a", "b", "c"], "a"), { prevId: null, nextId: "b", index: 1, total: 3 });
  assert.deepEqual(neighbors(["a", "b", "c"], "b"), { prevId: "a", nextId: "c", index: 2, total: 3 });
  assert.deepEqual(neighbors(["a", "b", "c"], "c"), { prevId: "b", nextId: null, index: 3, total: 3 });
  assert.deepEqual(neighbors(["only"], "only"), { prevId: null, nextId: null, index: 1, total: 1 });
});

test("前後の出品：一覧の並びがあればそれを使い、なければ保存順", () => {
  assert.deepEqual(resolveNavIds("b", ["c", "b", "a"], ["a", "b", "c"]), ["c", "b", "a"]);
  assert.deepEqual(resolveNavIds("z", ["c", "b", "a"], ["a", "b", "z"]), ["a", "b", "z"]);
  assert.deepEqual(parseLibraryNavIds(["a", "a", 1, "", "b"]), ["a", "b"]);
  assert.deepEqual(parseLibraryNavIds("nope"), []);
});
