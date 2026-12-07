import { formatYen } from "@/lib/format";
import { linkedLineUserId } from "@/lib/line-link";
import { type LineLink } from "@/lib/line-link";
import { deleteAppJson, listLineLinkNames, listNotifyQueueFolders, listRecords, readAppJson, writeAppJson } from "@/lib/store";
import { similarSearchUrl } from "@/lib/similar";
import { effectiveMinDropYen, sanitizeNotifyMinDropYen } from "@/lib/notify-threshold";
import { crossedTargetPrice } from "@/lib/target-price";
import type { ArchiveRecord } from "@/lib/types";
import { normalizeAccountKey, safeLineUserId, userFolder } from "@/lib/account";

export type NotifyEvent =
  | {
      kind: "drop";
      listingId: string;
      name: string;
      fromPrice: string;
      toPrice: string;
      deltaText: string;
      dropYen?: number;
      minDropYen?: number;
      bidLimitYen?: number;
      at: string;
    }
  | {
      kind: "ended";
      listingId: string;
      name: string;
      price: string;
      similarUrl?: string;
      at: string;
    }
  | {
      kind: "ending_soon";
      listingId: string;
      name: string;
      price: string;
      endsAtLabel: string;
      at: string;
    }
  | {
      kind: "target";
      listingId: string;
      name: string;
      price: string;
      targetPrice: string;
      at: string;
    };

export type NotifySettings = {
  enabled: boolean;
  /** この金額（円）以上の値下げのみ通知する。0 はすべての値下げを通知。 */
  minDropYen: number;
  /** 終了何時間前からリマインド通知するか。0 はオフ（例: 6 / 24）。 */
  remindEndingHours: number;
  /** 通知オフ時間帯の開始時刻（JST 0〜23、null でオフ時間帯なし）。 */
  quietStartHour: number | null;
  /** 通知オフ時間帯の終了時刻（JST 0〜23、null でオフ時間帯なし）。 */
  quietEndHour: number | null;
  updatedAt: string;
};

export type NotifySettingsPatch = Partial<
  Pick<NotifySettings, "enabled" | "minDropYen" | "remindEndingHours" | "quietStartHour" | "quietEndHour">
>;

export type NotifyHistoryItem = {
  kind: "drop" | "ended" | "ending_soon" | "target";
  listingId: string;
  name: string;
  summary: string;
};

export type NotifyHistoryEntry = {
  sentAt: string;
  dateKey: string;
  status: "sent" | "failed";
  dropCount: number;
  endedCount: number;
  endingSoonCount?: number;
  items: NotifyHistoryItem[];
};

type QueueDoc = {
  folder: string;
  events: NotifyEvent[];
};

const MAX_LINES_PER_GROUP = 10;

function clampHour(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 23) return null;
  return n;
}

export function normalizeNotifySettings(raw: Partial<NotifySettings> | null | undefined): NotifySettings {
  const minDropRaw = typeof raw?.minDropYen === "number" && Number.isFinite(raw.minDropYen) ? Math.floor(raw.minDropYen) : 0;
  const minDropYen = Math.max(0, Math.min(1_000_000, minDropRaw));
  const remindRaw =
    typeof raw?.remindEndingHours === "number" && Number.isFinite(raw.remindEndingHours)
      ? Math.floor(raw.remindEndingHours)
      : 0;
  const remindEndingHours = remindRaw === 6 || remindRaw === 24 ? remindRaw : 0;
  const quietStartHour = clampHour(raw?.quietStartHour);
  const quietEndHour = clampHour(raw?.quietEndHour);
  return {
    enabled: typeof raw?.enabled === "boolean" ? raw.enabled : true,
    minDropYen,
    remindEndingHours,
    quietStartHour: quietStartHour != null && quietEndHour != null ? quietStartHour : null,
    quietEndHour: quietStartHour != null && quietEndHour != null ? quietEndHour : null,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : "",
  };
}

/** 現在時刻（JST）が通知オフ時間帯に入っているか判定する */
export function isInQuietHours(
  now: Date,
  settings: Pick<NotifySettings, "quietStartHour" | "quietEndHour">,
): boolean {
  const { quietStartHour: start, quietEndHour: end } = settings;
  if (start == null || end == null || start === end) return false;
  const jstHour = (now.getUTCHours() + 9) % 24;
  if (start < end) {
    return jstHour >= start && jstHour < end;
  }
  // 日をまたぐ時間帯（例: 22時〜翌7時）
  return jstHour >= start || jstHour < end;
}

function extractDropYen(ev: Extract<NotifyEvent, { kind: "drop" }>): number {
  if (typeof ev.dropYen === "number" && Number.isFinite(ev.dropYen)) return ev.dropYen;
  const m = ev.deltaText.replace(/,/g, "").match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

/** ユーザーの通知条件（値下げしきい値・終了前リマインド有無）でイベントを絞り込む */
export function filterEventsForSettings(
  events: NotifyEvent[],
  settings: Pick<NotifySettings, "minDropYen" | "remindEndingHours">,
): NotifyEvent[] {
  return events.filter((ev) => {
    if (ev.kind === "drop") {
      const threshold = effectiveMinDropYen(ev.minDropYen, settings);
      return extractDropYen(ev) >= threshold;
    }
    if (ev.kind === "ending_soon") {
      return settings.remindEndingHours > 0;
    }
    return true;
  });
}

export function listingShortName(record: Pick<ArchiveRecord, "title">): string {
  const base = (record.title || "").replace(/\s+/g, " ").trim() || "出品";
  return base.length > 36 ? `${base.slice(0, 35)}…` : base;
}

function priceDisplay(record: Pick<ArchiveRecord, "priceLabel" | "priceYen">): string {
  if (record.priceLabel && record.priceLabel !== "—") return record.priceLabel;
  if (record.priceYen != null) return formatYen(record.priceYen);
  return "";
}

export function detectEvents(before: ArchiveRecord, after: ArchiveRecord, nowIso = new Date().toISOString()): NotifyEvent[] {
  const name = listingShortName(after);
  if (before.availability !== "ended" && after.availability === "ended") {
    return [
      {
        kind: "ended",
        listingId: after.id,
        name,
        price: priceDisplay(after) || priceDisplay(before),
        at: nowIso,
      },
    ];
  }
  const events: NotifyEvent[] = [];
  if (before.priceYen != null && after.priceYen != null && after.priceYen < before.priceYen) {
    const drop = before.priceYen - after.priceYen;
    events.push({
      kind: "drop",
      listingId: after.id,
      name,
      fromPrice: priceDisplay(before),
      toPrice: priceDisplay(after),
      deltaText: `${drop.toLocaleString("ja-JP")}円値下げ`,
      dropYen: drop,
      at: nowIso,
    });
  }
  if (crossedTargetPrice(before, after) && after.priceYen != null && after.targetPriceYen != null) {
    events.push({
      kind: "target",
      listingId: after.id,
      name,
      price: priceDisplay(after),
      targetPrice: formatYen(after.targetPriceYen),
      at: nowIso,
    });
  }
  return events;
}

/** お気に入り出品の終了時刻が指定時間以内に迫っている場合、終了前リマインドイベントを返す */
export function detectEndingSoonEvent(
  record: ArchiveRecord,
  remindHours: number,
  nowMs = Date.now(),
): NotifyEvent | null {
  if (isBoughtListing(record) || !isFavoriteListing(record) || remindHours <= 0 || record.availability === "ended") return null;
  if (!record.endTime) return null;
  const endMs = Date.parse(record.endTime);
  if (!Number.isFinite(endMs)) return null;
  const remainingMs = endMs - nowMs;
  if (remainingMs <= 0 || remainingMs > remindHours * 60 * 60 * 1000) return null;
  const hoursLeft = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  return {
    kind: "ending_soon",
    listingId: record.id,
    name: listingShortName(record),
    price: priceDisplay(record),
    endsAtLabel: record.endTimeLabel || `あと約${hoursLeft}時間`,
    at: new Date(nowMs).toISOString(),
  };
}

/** LINE通知の対象は、お気に入りに登録した出品だけ。価格の記録や掲載状況の更新とは別。 */
export function isFavoriteListing(record: Pick<ArchiveRecord, "favorite"> | null | undefined): boolean {
  return record?.favorite === true;
}

/** 「落札・購入した」にした出品は、毎朝の確認と通知の対象外 */
export function isBoughtListing(record: Pick<ArchiveRecord, "watchStatus"> | null | undefined): boolean {
  return record?.watchStatus === "bought";
}

/** 送る直前に、「落札・購入した」出品のイベントを待ち行列から外す */
export function filterEventsForBought(
  events: NotifyEvent[],
  records: ReadonlyArray<Pick<ArchiveRecord, "id" | "watchStatus">>,
): NotifyEvent[] {
  const bought = new Set(records.filter(isBoughtListing).map((r) => r.id));
  if (bought.size === 0) return events;
  return events.filter((ev) => !bought.has(ev.listingId));
}

/** 文面と出品ごとの条件に使う情報を、保存記録から足す */
export function enrichNotifyEvents(record: ArchiveRecord, events: NotifyEvent[]): NotifyEvent[] {
  const minDropYen = sanitizeNotifyMinDropYen(record.notifyMinDropYen);
  const similar = similarSearchUrl(record);
  return events.map((ev) => {
    if (ev.kind === "drop") {
      return {
        ...ev,
        ...(minDropYen != null ? { minDropYen } : {}),
        ...(record.bidLimitYen != null ? { bidLimitYen: record.bidLimitYen } : {}),
      };
    }
    if (ev.kind === "ended" && similar) return { ...ev, similarUrl: similar };
    return ev;
  });
}

/** 値下げ・終了を検知したあと、お気に入りの出品だけ待ち行列に乗せる。 */
export function eventsToQueue(
  before: ArchiveRecord,
  after: ArchiveRecord,
  nowIso = new Date().toISOString(),
): NotifyEvent[] {
  if (isBoughtListing(after) || isBoughtListing(before)) return [];
  if (!isFavoriteListing(after) && !isFavoriteListing(before)) return [];
  return enrichNotifyEvents(after, detectEvents(before, after, nowIso));
}

export function mergeEvents(existing: NotifyEvent[], incoming: NotifyEvent[]): NotifyEvent[] {
  const byKey = new Map<string, NotifyEvent>();
  for (const ev of existing) byKey.set(`${ev.kind}:${ev.listingId}`, ev);
  for (const ev of incoming) {
    const key = `${ev.kind}:${ev.listingId}`;
    const prev = byKey.get(key);
    if (prev && prev.kind === "drop" && ev.kind === "drop") {
      byKey.set(key, { ...ev, fromPrice: prev.fromPrice });
    } else {
      byKey.set(key, ev);
    }
    if (ev.kind === "ended") {
      byKey.delete(`drop:${ev.listingId}`);
      byKey.delete(`ending_soon:${ev.listingId}`);
      byKey.delete(`target:${ev.listingId}`);
    }
  }
  return [...byKey.values()];
}

function jstDateParts(now = new Date()): { dateKey: string; label: string } {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const y = jst.getUTCFullYear();
  const m = jst.getUTCMonth() + 1;
  const d = jst.getUTCDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  return { dateKey: `${y}-${pad(m)}-${pad(d)}`, label: `${m}月${d}日` };
}

export function nextStepLine(ev: NotifyEvent): string {
  if (ev.kind === "drop") {
    if (ev.bidLimitYen != null) return `次は：入札上限（${formatYen(ev.bidLimitYen)}）と比べてみよう`;
    return "次は：入札上限と比べてみよう";
  }
  if (ev.kind === "target") return "次は：入札上限と比べて、買うか考えてみよう";
  if (ev.kind === "ending_soon") return "次は：終了時刻を確認しよう";
  if (ev.kind === "ended" && ev.similarUrl) return `次は：似た出品を探そう ${ev.similarUrl}`;
  return "次は：似た出品を探そう";
}

export type WeeklyRecap = { dropCount: number; dropYen: number; endedCount: number };

export function isMondayInTokyo(now: Date): boolean {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", weekday: "short" }).format(now) === "Mon";
}

const WEEK_MS = 7 * 86_400_000;

/** お気に入り出品の、過去7日の値下げ（条件に合うもの）と終了の件数。別の日の小さな値下げは足し合わせない */
export function weeklyRecap(records: ReadonlyArray<ArchiveRecord>, prefs: { minDropYen: number }, now: Date): WeeklyRecap {
  const since = now.getTime() - WEEK_MS;
  const recap: WeeklyRecap = { dropCount: 0, dropYen: 0, endedCount: 0 };
  for (const record of records) {
    if (record.favorite !== true || isBoughtListing(record)) continue;
    const threshold = effectiveMinDropYen(record.notifyMinDropYen, prefs);
    const history = record.priceHistory ?? [];
    let listingDrop = 0;
    for (let i = 1; i < history.length; i += 1) {
      const at = Date.parse(history[i].at);
      if (!(at > since && at <= now.getTime())) continue;
      const before = history[i - 1].priceYen;
      const after = history[i].priceYen;
      if (before == null || after == null || after >= before) continue;
      const drop = before - after;
      if (drop > 0 && drop >= threshold) listingDrop += drop;
    }
    if (listingDrop > 0) {
      recap.dropCount += 1;
      recap.dropYen += listingDrop;
    }
    const endedAt = Date.parse(record.endedAt || "");
    if (record.availability === "ended" && endedAt > since && endedAt <= now.getTime()) recap.endedCount += 1;
  }
  return recap;
}

export function recapLines(recap: WeeklyRecap): string[] {
  const lines = ["【先週のまとめ】"];
  if (!recap.dropCount && !recap.endedCount) {
    return [...lines, "お気に入りの出品に、大きな変化はありませんでした。"];
  }
  if (recap.dropCount) lines.push(`値下げ ${recap.dropCount}件・合計${formatYen(recap.dropYen)}`);
  if (recap.endedCount) lines.push(`終了 ${recap.endedCount}件`);
  return lines;
}

export function digestText(events: NotifyEvent[], baseUrl: string, now = new Date(), recap?: WeeklyRecap | null): string | null {
  if (events.length === 0) return null;
  const { label } = jstDateParts(now);
  const drops = events.filter((e): e is Extract<NotifyEvent, { kind: "drop" }> => e.kind === "drop");
  const targets = events.filter((e): e is Extract<NotifyEvent, { kind: "target" }> => e.kind === "target");
  const endingSoon = events.filter((e): e is Extract<NotifyEvent, { kind: "ending_soon" }> => e.kind === "ending_soon");
  const ended = events.filter((e): e is Extract<NotifyEvent, { kind: "ended" }> => e.kind === "ended");
  const dropIds = new Set(drops.map((ev) => ev.listingId));
  const targetById = new Map(targets.map((ev) => [ev.listingId, ev]));
  const standaloneTargets = targets.filter((ev) => !dropIds.has(ev.listingId));
  const lines: string[] = [`おくからのお知らせ（${label}）`];

  if (drops.length > 0) {
    lines.push("", `【値下げ】${drops.length}件`);
    for (const ev of drops.slice(0, MAX_LINES_PER_GROUP)) {
      const hit = targetById.get(ev.listingId);
      const priceLine = hit
        ? `　${ev.fromPrice} → ${ev.toPrice}（${ev.deltaText}）目標の${hit.targetPrice}に届きました`
        : `　${ev.fromPrice} → ${ev.toPrice}（${ev.deltaText}）`;
      lines.push(`・${ev.name}`, priceLine, `　${nextStepLine(ev)}`);
    }
    if (drops.length > MAX_LINES_PER_GROUP) lines.push(`　ほか${drops.length - MAX_LINES_PER_GROUP}件`);
  }

  if (standaloneTargets.length > 0) {
    lines.push("", `【値下げ待ち】${standaloneTargets.length}件`);
    for (const ev of standaloneTargets.slice(0, MAX_LINES_PER_GROUP)) {
      lines.push(`・${ev.name}`, `　いま ${ev.price}（目標の${ev.targetPrice}に届きました）`, `　${nextStepLine(ev)}`);
    }
    if (standaloneTargets.length > MAX_LINES_PER_GROUP) {
      lines.push(`　ほか${standaloneTargets.length - MAX_LINES_PER_GROUP}件`);
    }
  }

  if (endingSoon.length > 0) {
    lines.push("", `【まもなく終了】${endingSoon.length}件`);
    for (const ev of endingSoon.slice(0, MAX_LINES_PER_GROUP)) {
      lines.push(`・${ev.name}${ev.price ? `（${ev.price}）` : ""}`, `　終了目安: ${ev.endsAtLabel}`, `　${nextStepLine(ev)}`);
    }
    if (endingSoon.length > MAX_LINES_PER_GROUP) lines.push(`　ほか${endingSoon.length - MAX_LINES_PER_GROUP}件`);
  }

  if (ended.length > 0) {
    lines.push("", `【終了】${ended.length}件`);
    for (const ev of ended.slice(0, MAX_LINES_PER_GROUP)) {
      lines.push(`・${ev.name}${ev.price ? `（${ev.price}）` : ""}`, `　${nextStepLine(ev)}`);
    }
    if (ended.length > MAX_LINES_PER_GROUP) lines.push(`　ほか${ended.length - MAX_LINES_PER_GROUP}件`);
  }

  if (recap) lines.push("", ...recapLines(recap));

  const cleanBase = baseUrl.replace(/\/$/, "");
  lines.push("", `保存した出品を見る`, `${cleanBase}/`);
  return lines.join("\n");
}

function settingsKey(folder: string): string {
  return `notify/settings/${folder}.json`;
}

function queueKey(folder: string, dateKey: string): string {
  return `notify/queue/${folder}/${dateKey}.json`;
}

function historyKey(folder: string): string {
  return `notify/history/${folder}.json`;
}

const MAX_HISTORY_ENTRIES = 20;

export async function getNotifyHistory(folder: string): Promise<NotifyHistoryEntry[]> {
  const saved = await readAppJson<NotifyHistoryEntry[]>(historyKey(folder));
  return Array.isArray(saved) ? saved : [];
}

export async function appendNotifyHistory(folder: string, entry: NotifyHistoryEntry): Promise<NotifyHistoryEntry[]> {
  const current = await getNotifyHistory(folder);
  const next = [entry, ...current].slice(0, MAX_HISTORY_ENTRIES);
  await writeAppJson(historyKey(folder), next);
  return next;
}

export function buildHistoryEntry(
  events: NotifyEvent[],
  dateKey: string,
  status: "sent" | "failed",
  sentAt: string,
): NotifyHistoryEntry {
  const drops = events.filter((e): e is Extract<NotifyEvent, { kind: "drop" }> => e.kind === "drop");
  const targets = events.filter((e): e is Extract<NotifyEvent, { kind: "target" }> => e.kind === "target");
  const endingSoon = events.filter((e): e is Extract<NotifyEvent, { kind: "ending_soon" }> => e.kind === "ending_soon");
  const ended = events.filter((e): e is Extract<NotifyEvent, { kind: "ended" }> => e.kind === "ended");
  const dropIds = new Set(drops.map((ev) => ev.listingId));
  const items: NotifyHistoryItem[] = [
    ...drops.map((ev) => ({
      kind: "drop" as const,
      listingId: ev.listingId,
      name: ev.name,
      summary: `${ev.fromPrice} → ${ev.toPrice}（${ev.deltaText}）`,
    })),
    ...targets
      .filter((ev) => !dropIds.has(ev.listingId))
      .map((ev) => ({
        kind: "target" as const,
        listingId: ev.listingId,
        name: ev.name,
        summary: `目標の${ev.targetPrice}に届きました（${ev.price}）`,
      })),
    ...endingSoon.map((ev) => ({
      kind: "ending_soon" as const,
      listingId: ev.listingId,
      name: ev.name,
      summary: `まもなく終了（${ev.endsAtLabel}）`,
    })),
    ...ended.map((ev) => ({
      kind: "ended" as const,
      listingId: ev.listingId,
      name: ev.name,
      summary: ev.price ? `終了（${ev.price}）` : "終了",
    })),
  ].slice(0, 10);
  return {
    sentAt,
    dateKey,
    status,
    dropCount: drops.length,
    endedCount: ended.length,
    ...(endingSoon.length > 0 ? { endingSoonCount: endingSoon.length } : {}),
    items,
  };
}

export function folderFromRecordPath(pathKey: string): string | null {
  const m = pathKey.match(/^records\/([^/]+)\/[^/]+\.json$/);
  if (!m) return null;
  return m[1] === "me" ? null : m[1];
}

export async function getNotifySettings(folder: string): Promise<NotifySettings> {
  const saved = await readAppJson<Partial<NotifySettings>>(settingsKey(folder));
  return normalizeNotifySettings(saved);
}

export async function putNotifySettings(
  folder: string,
  patch: boolean | NotifySettingsPatch,
): Promise<NotifySettings> {
  const current = await getNotifySettings(folder);
  const merged =
    typeof patch === "boolean"
      ? { ...current, enabled: patch }
      : { ...current, ...patch };
  const next = normalizeNotifySettings({
    ...merged,
    updatedAt: new Date().toISOString(),
  });
  await writeAppJson(settingsKey(folder), next);
  return next;
}

export async function settingsForEmail(accountKey: string): Promise<{
  enabled: boolean;
  minDropYen: number;
  remindEndingHours: number;
  quietStartHour: number | null;
  quietEndHour: number | null;
  lineLinked: boolean;
  history: NotifyHistoryEntry[];
}> {
  const normalized = normalizeAccountKey(accountKey);
  if (!normalized) {
    return {
      enabled: false,
      minDropYen: 0,
      remindEndingHours: 0,
      quietStartHour: null,
      quietEndHour: null,
      lineLinked: false,
      history: [],
    };
  }
  const folder = userFolder(normalized);
  const [settings, lineUserId, history] = await Promise.all([
    getNotifySettings(folder),
    linkedLineUserId(normalized),
    getNotifyHistory(folder),
  ]);
  return {
    enabled: settings.enabled,
    minDropYen: settings.minDropYen,
    remindEndingHours: settings.remindEndingHours,
    quietStartHour: settings.quietStartHour,
    quietEndHour: settings.quietEndHour,
    lineLinked: Boolean(lineUserId),
    history,
  };
}

export async function queueEventsForPath(pathKey: string, events: NotifyEvent[], now = new Date()): Promise<void> {
  if (events.length === 0) return;
  const folder = folderFromRecordPath(pathKey);
  if (!folder) return;
  const { dateKey } = jstDateParts(now);
  const key = queueKey(folder, dateKey);
  const current = await readAppJson<QueueDoc>(key);
  const merged = mergeEvents(current?.events ?? [], events);
  await writeAppJson(key, { folder, events: merged });
}

export async function linkedRecipients(): Promise<Map<string, string>> {
  const names = await listLineLinkNames();
  const newest = new Map<string, { lineUserId: string; linkedAt: string }>();
  for (const name of names) {
    const rec = await readAppJson<LineLink>(`links/${name}`);
    if (!rec) continue;
    const account = normalizeAccountKey(rec.email);
    if (!account || !safeLineUserId(rec.lineUserId)) continue;
    const folder = userFolder(account);
    const prev = newest.get(folder);
    if (!prev || rec.linkedAt > prev.linkedAt) {
      newest.set(folder, { lineUserId: rec.lineUserId, linkedAt: rec.linkedAt });
    }
  }
  const map = new Map<string, string>();
  for (const [folder, v] of newest) map.set(folder, v.lineUserId);
  return map;
}

export type DigestReport = {
  sent: number;
  skippedDisabled: number;
  skippedUnlinked: number;
  skippedQuiet: number;
  failed: number;
};

export async function sendDigests(opts: {
  baseUrl: string;
  now?: Date;
  push?: (lineUserId: string, text: string) => Promise<boolean>;
}): Promise<DigestReport> {
  const now = opts.now ?? new Date();
  const { dateKey } = jstDateParts(now);
  const push = opts.push ?? defaultLinePush;
  const [folders, recipients] = await Promise.all([listNotifyQueueFolders(), linkedRecipients()]);
  const report: DigestReport = { sent: 0, skippedDisabled: 0, skippedUnlinked: 0, skippedQuiet: 0, failed: 0 };

  for (const folder of folders) {
    const key = queueKey(folder, dateKey);
    const doc = await readAppJson<QueueDoc>(key);
    if (!doc || !doc.events?.length) continue;

    const settings = await getNotifySettings(folder);
    if (!settings.enabled) {
      await deleteAppJson(key);
      report.skippedDisabled += 1;
      continue;
    }
    if (isInQuietHours(now, settings)) {
      // オフ時間帯中はキューを残し、次の巡回で送信する
      report.skippedQuiet += 1;
      continue;
    }
    const lineUserId = recipients.get(folder);
    if (!lineUserId) {
      await deleteAppJson(key);
      report.skippedUnlinked += 1;
      continue;
    }
    const records = await listRecords(folder).catch(() => []);
    const filtered = filterEventsForBought(filterEventsForSettings(doc.events, settings), records);
    let recap: WeeklyRecap | null = null;
    if (isMondayInTokyo(now) && filtered.length > 0) {
      recap = weeklyRecap(records, settings, now);
    }
    const text = digestText(filtered, opts.baseUrl, now, recap);
    if (!text) {
      await deleteAppJson(key);
      continue;
    }
    const ok = await push(lineUserId, text);
    const entry = buildHistoryEntry(filtered, dateKey, ok ? "sent" : "failed", now.toISOString());
    await appendNotifyHistory(folder, entry).catch(() => undefined);
    if (ok) {
      await deleteAppJson(key);
      report.sent += 1;
    } else {
      report.failed += 1;
    }
  }
  return report;
}

async function defaultLinePush(lineUserId: string, text: string): Promise<boolean> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN || "";
  if (!token) return false;
  try {
    const res = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: lineUserId,
        messages: [{ type: "text", text }],
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
