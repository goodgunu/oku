import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSavingsSinceSave, savingsSinceSave, sinceSave } from "../lib/price-history";
import type { ArchiveRecord, PricePoint } from "../lib/types";

function point(at: string, yen: number): PricePoint {
  return { at, priceLabel: `${yen.toLocaleString("ja-JP")}円`, priceYen: yen };
}

function item(overrides: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "u1",
    source: "mercari",
    sourceUrl: "https://jp.mercari.com/item/m1",
    title: "t",
    priceYen: 10000,
    priceLabel: "10,000円",
    priceKind: "price",
    buyNowYen: null,
    bidCount: null,
    seller: "",
    condition: "",
    shipping: "",
    prefecture: "",
    category: "",
    endTimeLabel: "",
    postedAt: null,
    description: "",
    availability: "live",
    detailLevel: "full",
    photos: [],
    savedAt: "2026-10-20T00:00:00.000Z",
    updatedAt: "2026-10-28T00:00:00.000Z",
    memo: "",
    ...overrides,
  };
}

test("savingsSinceSave sums drops and rises from the first saved price", () => {
  const items = [
    item({ id: "down1", priceYen: 7000, priceLabel: "7,000円", priceHistory: [point("2026-10-20T00:00:00.000Z", 10000), point("2026-10-28T00:00:00.000Z", 7000)] }),
    item({ id: "down2", priceYen: 4000, priceLabel: "4,000円", priceHistory: [point("2026-10-20T00:00:00.000Z", 5000), point("2026-10-28T00:00:00.000Z", 4000)] }),
    item({ id: "up1", priceYen: 12000, priceLabel: "12,000円", priceHistory: [point("2026-10-20T00:00:00.000Z", 10000), point("2026-10-28T00:00:00.000Z", 12000)] }),
    item({ id: "same", priceYen: 8000, priceLabel: "8,000円", priceHistory: [point("2026-10-20T00:00:00.000Z", 8000)] }),
    item({ id: "none", priceYen: 3000, priceLabel: "3,000円", priceHistory: [] }),
  ];
  const summary = savingsSinceSave(items);
  assert.equal(summary.droppedCount, 2);
  assert.equal(summary.savedYen, 4000);
  assert.equal(summary.roseCount, 1);
  assert.equal(summary.roseYen, 2000);
  assert.equal(
    formatSavingsSinceSave(summary),
    "保存時から 2件で合計 4,000円安くなっています ／ 1件は合計 2,000円高くなっています",
  );
  assert.equal(formatSavingsSinceSave({ droppedCount: 1, savedYen: 1500, roseCount: 0, roseYen: 0 }), "保存時から 1件で合計 1,500円安くなっています");
  assert.equal(formatSavingsSinceSave({ droppedCount: 0, savedYen: 0, roseCount: 0, roseYen: 0 }), null);
});

test("sinceSave stays null when there is no saved price to compare", () => {
  assert.equal(sinceSave(item({ priceHistory: undefined })), null);
  assert.equal(sinceSave(item({ priceHistory: [] })), null);
});
