import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import manifest from "../app/manifest";
import { sharedListingUrl } from "../lib/share-target";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

test("共有の url パラメータから出品URLを取り出す", () => {
  assert.equal(
    sharedListingUrl({ url: "https://auctions.yahoo.co.jp/jp/auction/h1248094934" }),
    "https://auctions.yahoo.co.jp/jp/auction/h1248094934",
  );
});

test("本文に混ざったURLと、Androidがよく送る title+text の形からも取り出す", () => {
  assert.equal(
    sharedListingUrl({ text: "見て https://paypayfleamarket.yahoo.co.jp/item/z632124618?x=1 です" }),
    "https://paypayfleamarket.yahoo.co.jp/item/z632124618",
  );
  assert.equal(
    sharedListingUrl({
      title: "出品をシェア",
      text: "https://jp.mercari.com/item/m53988257465",
    }),
    "https://jp.mercari.com/item/m53988257465",
  );
  assert.equal(
    sharedListingUrl({
      title: "https://jmty.jp/tokyo/sale-ele/article-abc12",
      text: "ジモティーの投稿",
    }),
    "https://jmty.jp/tokyo/sale-ele/article-abc12",
  );
});

test("url が対応外でも、text にあればそちらを使う。どれにも無ければ null", () => {
  assert.equal(
    sharedListingUrl({
      url: "https://example.com/item/x",
      text: "これ https://auctions.yahoo.co.jp/jp/auction/h1248094934",
    }),
    "https://auctions.yahoo.co.jp/jp/auction/h1248094934",
  );
  assert.equal(sharedListingUrl({ title: "Hello", text: "world" }), null);
  assert.equal(sharedListingUrl({}), null);
});

test("マニフェストに GET の share_target がある", () => {
  const target = manifest().share_target;
  assert.ok(target);
  assert.equal(target?.action, "/share-target");
  assert.equal((target?.method || "GET").toUpperCase(), "GET");
  assert.equal(target?.params.title, "title");
  assert.equal(target?.params.text, "text");
  assert.equal(target?.params.url, "url");
});

test("詳細ページに、のこすへの静かな案内がある", () => {
  const src = read("components/listing-detail.tsx");
  assert.match(src, /気になる車は、のこすで残せるよ/);
  assert.match(src, /https:\/\/fleet-maple-mto3zo3\.vercel\.app/);
});
