import { currentUser, unauthorized } from "@/lib/current-user";
import { addWatchRule, deleteWatchRule, listWatchRules, sanitizeWatchInput } from "@/lib/watchlist";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const rules = await listWatchRules(user.folder);
  return Response.json({ rules });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  let body: { kind?: unknown; query?: unknown; source?: unknown };
  try {
    body = (await request.json()) as { kind?: unknown; query?: unknown; source?: unknown };
  } catch {
    return Response.json({ message: "入力を読み取れませんでした。" }, { status: 400 });
  }
  const clean = sanitizeWatchInput(body);
  if (!clean) {
    return Response.json({ message: "キーワードまたは出品者名を入力してください。" }, { status: 400 });
  }
  const { rules, added } = await addWatchRule(user.folder, clean);
  return Response.json({ rules, added });
}

export async function DELETE(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  if (!id) {
    return Response.json({ message: "削除するIDを指定してください。" }, { status: 400 });
  }
  const rules = await deleteWatchRule(user.folder, id);
  return Response.json({ rules });
}
