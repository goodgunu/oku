import assert from "node:assert/strict";
import { test } from "node:test";
import { SORT_PRESETS, presetIdOf, priceDropYen, sortListings } from "../lib/library-sort";
import type { ArchiveRecord } from "../lib/types";

const NOW = Date.parse("2026-12-07T00:00:00Z");
function rec(id: string, extra: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id,
    source: "yahoo-auction",
    priceKind: "current_bid",
    detailLevel: "full",
    sourceUrl: "",
    savedAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    availability: "live",
    title: id,
    priceYen: 1000,
    priceLabel: "1,000円",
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
const hist = (...prices: number[]) => prices.map((p, i) => ({ at: `2026-12-0${i + 1}T00:00:00Z`, priceLabel: `${p}円`, priceYen: p }));
const ids = (l: ArchiveRecord[]) => l.map((r) => r.id);

test("終了が近い順：近い順に並び、終了済み・時刻なし・過ぎたものは最後", () => {
  const list = [
    rec("none"),
    rec("far", { endTime: "2026-12-20T00:00:00Z" }),
    rec("ended", { availability: "ended", endTime: "2026-12-08T00:00:00Z" }),
    rec("near", { endTime: "2026-12-07T05:00:00Z" }),
    rec("past", { endTime: "2026-12-01T00:00:00Z" }),
  ];
  const sorted = sortListings(list, { key: "ending", dir: "asc" }, NOW);
  assert.deepEqual(ids(sorted).slice(0, 2), ["near", "far"]);
  assert.deepEqual(new Set(ids(sorted).slice(2)), new Set(["none", "ended", "past"]));
});

test("値下げ幅が大きい順：下がった額が大きい順で、下がっていないものは最後", () => {
  const list = [
    rec("small", { priceHistory: hist(10000, 9000) }),
    rec("up", { priceHistory: hist(1000, 2000) }),
    rec("big", { priceHistory: hist(50000, 30000, 20000) }),
    rec("single", { priceHistory: hist(5000) }),
  ];
  assert.equal(priceDropYen(list[2]), 30000);
  assert.equal(priceDropYen(list[1]), null);
  assert.deepEqual(ids(sortListings(list, { key: "drop", dir: "desc" }, NOW)).slice(0, 2), ["big", "small"]);
});

test("並べ替えの選択肢に両方あり、IDから戻せる", () => {
  const labels = SORT_PRESETS.map((p) => p.label);
  assert.ok(labels.includes("終了が近い順"));
  assert.ok(labels.includes("値下げ幅が大きい順"));
  assert.equal(presetIdOf({ key: "drop", dir: "desc" }), "drop-desc");
  assert.equal(presetIdOf({ key: "ending", dir: "asc" }), "ending-asc");
});
