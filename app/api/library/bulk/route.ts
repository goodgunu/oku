import { currentUser, unauthorized } from "@/lib/current-user";
import { parseBulkRequest } from "@/lib/bulk";
import { deleteRecord, getRecord, putRecord } from "@/lib/store";

/** 選んだ出品をまとめてお気に入り／解除／見送り／検討中／削除する。自分の保存分だけが対象 */
export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "入力を読み取れませんでした。" }, { status: 400 });
  }
  const req = parseBulkRequest(body);
  if (!req) return Response.json({ message: "操作の内容が正しくありません。" }, { status: 400 });

  const done: string[] = [];
  const failed: string[] = [];
  // 少しずつ並べて処理する（保存先への同時アクセスを増やしすぎない）
  for (let i = 0; i < req.ids.length; i += 5) {
    const chunk = req.ids.slice(i, i + 5);
    await Promise.all(
      chunk.map(async (id) => {
        try {
          if (req.action === "delete") {
            const existing = await getRecord(user.folder, id);
            if (!existing) return void failed.push(id);
            await deleteRecord(user.folder, id);
          } else {
            const existing = await getRecord(user.folder, id);
            if (!existing) return void failed.push(id);
            const next = { ...existing, updatedAt: new Date().toISOString() };
            if (req.action === "favorite") next.favorite = true;
            else if (req.action === "unfavorite") delete next.favorite;
            else if (req.action === "pass") next.watchStatus = "passed";
            else if (req.action === "watch") next.watchStatus = "watching";
            await putRecord(user.folder, next);
          }
          done.push(id);
        } catch {
          failed.push(id);
        }
      }),
    );
  }
  return Response.json({ action: req.action, done, failed });
}
