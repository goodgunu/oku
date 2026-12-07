import assert from "node:assert/strict";
import { test } from "node:test";
import { BULK_MAX, parseBulkRequest } from "../lib/bulk";

test("まとめて操作の入力：正しい形だけ通し、IDは重複を外す", () => {
  assert.deepEqual(parseBulkRequest({ action: "delete", ids: ["a123456789", "a123456789", "b123456789"] }), {
    action: "delete",
    ids: ["a123456789", "b123456789"],
  });
  assert.equal(parseBulkRequest({ action: "favorite", ids: ["a123456789"] })?.action, "favorite");
  assert.equal(parseBulkRequest({ action: "pass", ids: ["a123456789"] })?.action, "pass");
  assert.equal(parseBulkRequest({ action: "watch", ids: ["a123456789"] })?.action, "watch");
});

test("まとめて操作の入力：変な操作・空・多すぎ・変なIDは断る", () => {
  assert.equal(parseBulkRequest(null), null);
  assert.equal(parseBulkRequest({ action: "archive", ids: ["a123456789"] }), null);
  assert.equal(parseBulkRequest({ action: "delete", ids: [] }), null);
  assert.equal(parseBulkRequest({ action: "delete", ids: "a123456789" }), null);
  assert.equal(parseBulkRequest({ action: "delete", ids: ["../etc/passwd"] }), null);
  assert.equal(parseBulkRequest({ action: "delete", ids: Array.from({ length: BULK_MAX + 1 }, (_, i) => `a${String(i).padStart(9, "0")}`) }), null);
});
