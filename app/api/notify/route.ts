import { currentUser, unauthorized } from "@/lib/current-user";
import { putNotifySettings, settingsForEmail, type NotifySettingsPatch } from "@/lib/notify";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const state = await settingsForEmail(user.email);
  return Response.json(state);
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ message: "設定を読み取れませんでした。" }, { status: 400 });
  }
  const patch: NotifySettingsPatch = {};
  if (body.enabled !== undefined) {
    if (typeof body.enabled !== "boolean") {
      return Response.json({ message: "enabled は boolean で指定してください。" }, { status: 400 });
    }
    patch.enabled = body.enabled;
  }
  if (body.minDropYen !== undefined) {
    if (typeof body.minDropYen !== "number" || !Number.isFinite(body.minDropYen) || body.minDropYen < 0) {
      return Response.json({ message: "minDropYen は 0 以上の数値で指定してください。" }, { status: 400 });
    }
    patch.minDropYen = body.minDropYen;
  }
  if (body.remindEndingHours !== undefined) {
    if (body.remindEndingHours !== 0 && body.remindEndingHours !== 6 && body.remindEndingHours !== 24) {
      return Response.json({ message: "remindEndingHours は 0 / 6 / 24 のいずれかで指定してください。" }, { status: 400 });
    }
    patch.remindEndingHours = body.remindEndingHours;
  }
  if (body.quietStartHour !== undefined || body.quietEndHour !== undefined) {
    const start = body.quietStartHour === null ? null : Number(body.quietStartHour);
    const end = body.quietEndHour === null ? null : Number(body.quietEndHour);
    if (start === null || end === null) {
      patch.quietStartHour = null;
      patch.quietEndHour = null;
    } else if (Number.isInteger(start) && start >= 0 && start <= 23 && Number.isInteger(end) && end >= 0 && end <= 23) {
      patch.quietStartHour = start;
      patch.quietEndHour = end;
    } else {
      return Response.json({ message: "通知オフ時間帯は 0〜23 の整数で指定してください。" }, { status: 400 });
    }
  }
  if (Object.keys(patch).length === 0) {
    return Response.json({ message: "更新する設定項目がありません。" }, { status: 400 });
  }
  await putNotifySettings(user.folder, patch);
  const state = await settingsForEmail(user.email);
  return Response.json(state);
}
