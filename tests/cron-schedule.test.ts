import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

test("毎日の確認は UTC 22:00（日本時間の朝7時）に1回だけ", () => {
  const vercel = JSON.parse(readFileSync(path.join(process.cwd(), "vercel.json"), "utf8")) as {
    crons: Array<{ path: string; schedule: string }>;
  };
  assert.equal(vercel.crons.length, 1);
  assert.equal(vercel.crons[0].path, "/api/cron/check");
  assert.equal(vercel.crons[0].schedule, "0 22 * * *");
});
