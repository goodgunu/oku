import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BULK_SAVE_LIMIT,
  capBulkUrls,
  extractListingUrls,
  formatBulkSaveSummary,
} from "../lib/bulk-urls";

test("extractListingUrls picks unique http(s) URLs and ignores surrounding text", () => {
  const text = `
これと https://auctions.yahoo.co.jp/jp/auction/u111
https://jp.mercari.com/item/m222、
https://auctions.yahoo.co.jp/jp/auction/u111
それと https://paypayfleamarket.yahoo.co.jp/item/p333.
`;
  assert.deepEqual(extractListingUrls(text), [
    "https://auctions.yahoo.co.jp/jp/auction/u111",
    "https://jp.mercari.com/item/m222",
    "https://paypayfleamarket.yahoo.co.jp/item/p333",
  ]);
  assert.deepEqual(extractListingUrls("   "), []);
  assert.deepEqual(extractListingUrls("出品のメモだけ"), []);
});

test("capBulkUrls keeps the first 5 and reports how many were left out", () => {
  const urls = ["a", "b", "c", "d", "e", "f", "g"].map((id) => `https://example.com/${id}`);
  assert.equal(BULK_SAVE_LIMIT, 5);
  const capped = capBulkUrls(urls);
  assert.deepEqual(capped.urls, urls.slice(0, 5));
  assert.equal(capped.omitted, 2);
  assert.deepEqual(capBulkUrls(urls.slice(0, 3)), { urls: urls.slice(0, 3), omitted: 0 });
});

test("formatBulkSaveSummary explains saved, already-saved, failed, and leftover URLs", () => {
  assert.equal(
    formatBulkSaveSummary({ saved: 3, updated: 1, failed: 1, omitted: 2 }),
    "3件を保存しました。1件はすでに保存してありました。内容を更新しました。1件は保存できませんでした。一度に保存できるのは5件までなので、残りの2件は次に貼ってください。",
  );
  assert.equal(formatBulkSaveSummary({ saved: 1, updated: 0, failed: 0, omitted: 0 }), "1件を保存しました。");
  assert.equal(formatBulkSaveSummary({ saved: 0, updated: 0, failed: 0, omitted: 0 }), "");
});
