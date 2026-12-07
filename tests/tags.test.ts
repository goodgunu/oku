import assert from "node:assert/strict";
import { test } from "node:test";
import { addTag, hasTag, normalizeTag, normalizeTags, removeTag, tagsInUse } from "../lib/tags";
import { matchesQuery, sourceCounts } from "../lib/library-filter";
import type { ArchiveRecord } from "../lib/types";

test("タグ1つをそろえる：空白・# を外し、20文字まで", () => {
  assert.equal(normalizeTag("  #本命  "), "本命");
  assert.equal(normalizeTag("ＧＴ－Ｒ　用"), "GT-R 用");
  assert.equal(normalizeTag("   "), null);
  assert.equal(normalizeTag(3), null);
  assert.equal(normalizeTag("あ".repeat(30))!.length, 20);
});

test("タグの並び：重複（大文字小文字も）と空を外し、最大10個", () => {
  assert.deepEqual(normalizeTags(["本命", "本命", " ", "Nikon", "nikon", 5]), ["本命", "Nikon"]);
  assert.equal(normalizeTags(Array.from({ length: 15 }, (_, i) => `t${i}`)).length, 10);
  assert.deepEqual(normalizeTags("本命"), []);
  assert.deepEqual(normalizeTags(undefined), []);
});

test("足す・消す・使われているタグ", () => {
  assert.deepEqual(addTag(undefined, "#本命"), ["本命"]);
  assert.deepEqual(addTag(["本命"], "本命"), ["本命"]);
  assert.deepEqual(removeTag(["本命", "保留"], "本命"), ["保留"]);
  assert.deepEqual(tagsInUse([{ tags: ["保留", "本命"] }, { tags: ["本命"] }, {}]), [
    { tag: "本命", count: 2 },
    { tag: "保留", count: 1 },
  ]);
  assert.equal(hasTag({ tags: ["Nikon"] }, "nikon"), true);
  assert.equal(hasTag({}, null), true);
  assert.equal(hasTag({}, "本命"), false);
});

function rec(extra: Partial<ArchiveRecord>): ArchiveRecord {
  return {
    id: "x1",
    source: "yahoo-auction",
    priceKind: "current_bid",
    detailLevel: "full",
    sourceUrl: "",
    savedAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    availability: "live",
    title: "ニコン Z6",
    priceYen: 1,
    priceLabel: "1円",
    bidCount: null,
    seller: "",
    sellerId: "",
    endTime: "",
    endTimeLabel: "",
    condition: "",
    prefecture: "",
    shipping: "",
    description: "",
    buyNowYen: null,
    photos: [],
    memo: "",
    ...extra,
  };
}

test("キーワード検索はメモ・時刻つきメモ・タグにも当たり、複数語はすべて含むものだけ", () => {
  const r = rec({ memo: "傷あり", memoEntries: [{ at: "2026-12-01T00:00:00Z", text: "質問済み" }], tags: ["本命"] });
  assert.equal(matchesQuery(r, "傷"), true);
  assert.equal(matchesQuery(r, "質問"), true);
  assert.equal(matchesQuery(r, "本命"), true);
  assert.equal(matchesQuery(r, "#本命"), true);
  assert.equal(matchesQuery(r, "ニコン 本命"), true);
  assert.equal(matchesQuery(r, "ニコン 保留"), false);
  assert.equal(matchesQuery(r, "  "), true);
});

test("サイト別件数はタグの絞り込みも反映する", () => {
  const a = rec({ id: "a", tags: ["本命"] });
  const b = rec({ id: "b", source: "mercari" });
  assert.equal(sourceCounts([a, b], "all", "", false).all, 2);
  const c = sourceCounts([a, b], "all", "", false, Date.now(), "本命");
  assert.equal(c.all, 1);
  assert.equal(c.mercari, 0);
});
