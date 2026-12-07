import { currentUser, unauthorized } from "@/lib/current-user";
import { collectAccountExport, exportFileStamp } from "@/lib/account-data";

/** 保存した出品・ウォッチ・通知設定を JSON で書き出す */
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const payload = await collectAccountExport(user.folder);
  const body = `${JSON.stringify(payload, null, 2)}\n`;
  const filename = `oku-data-${exportFileStamp(payload.exportedAt)}.json`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
