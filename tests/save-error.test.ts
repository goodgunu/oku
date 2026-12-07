import assert from "node:assert/strict";
import { test } from "node:test";
import { explainSaveError, formatSaveError } from "../lib/save-error";

test("保存フォームの失敗を理由と次の一手に分ける", () => {
  assert.equal(explainSaveError("", undefined).kind, "empty");
  const unsupported = explainSaveError("対応しているサイトの出品ページURLを貼ってください。\n対応: ヤフオク");
  assert.equal(unsupported.kind, "unsupported");
  assert.match(unsupported.next, /1件の出品ページ/);

  const missing = explainSaveError("出品ページが見つかりませんでした。", 404);
  assert.equal(missing.kind, "not_found");
  assert.match(missing.next, /公開されているか/);

  const gone = explainSaveError("メルカリの商品ページを読み取れませんでした（削除済み・非公開の可能性があります）。");
  assert.equal(gone.kind, "gone");

  const busy = explainSaveError("出品ページを今は取得できませんでした。しばらくしてからもう一度試してください。", 503);
  assert.equal(busy.kind, "transient");
  assert.match(busy.next, /しばらくして/);

  const network = explainSaveError("通信に失敗しました。もう一度試してください。");
  assert.equal(network.kind, "network");

  const text = formatSaveError(explainSaveError("出品ページが見つかりませんでした。", 404));
  assert.match(text, /^出品ページが見つかりませんでした。\n次は：/);
});
