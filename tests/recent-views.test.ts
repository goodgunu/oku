import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRecentViews, recordRecentView, RECENT_VIEWS_MAX } from "../lib/recent-views";

test("最近見た出品：新しいものを先頭に、同じIDは一つ、最大8件", () => {
  const first = recordRecentView([], { id: "a", title: "A" });
  assert.deepEqual(first, [{ id: "a", title: "A" }]);
  const moved = recordRecentView(
    [
      { id: "b", title: "B" },
      { id: "a", title: "古いA" },
    ],
    { id: "a", title: "新しいA" },
  );
  assert.deepEqual(moved, [
    { id: "a", title: "新しいA" },
    { id: "b", title: "B" },
  ]);
  const many = Array.from({ length: 10 }, (_, i) => ({ id: `id${i}`, title: `t${i}` }));
  const capped = recordRecentView(many, { id: "new", title: "新規" });
  assert.equal(capped.length, RECENT_VIEWS_MAX);
  assert.equal(capped[0]?.id, "new");
  assert.equal(capped[7]?.id, "id6");
  assert.equal(recordRecentView([], { id: "  ", title: "x" }).length, 0);
  assert.deepEqual(parseRecentViews([{ id: "x" }, { id: "x", title: "重複" }, { title: "no-id" }, "z"]), [
    { id: "x", title: "無題" },
  ]);
});
