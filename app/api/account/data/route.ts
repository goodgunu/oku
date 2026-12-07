import { currentUser, unauthorized } from "@/lib/current-user";
import { deleteAllAccountData, isDeleteAllConfirmed } from "@/lib/account-data";

/** 保存データをすべて消す。確認の文言が一致したときだけ実行する */
export async function DELETE(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "入力を読み取れませんでした。" }, { status: 400 });
  }
  if (!isDeleteAllConfirmed(body)) {
    return Response.json(
      { message: "確認のため、すべて消す と入力してください。" },
      { status: 400 },
    );
  }
  const result = await deleteAllAccountData(user.folder, user.email);
  return Response.json({
    ok: true,
    listingCount: result.listingCount,
    message: result.listingCount
      ? `${result.listingCount}件の保存データを削除しました。`
      : "削除する保存データはありませんでした。",
  });
}
