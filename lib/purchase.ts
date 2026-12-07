import { formatYen } from "@/lib/format";
import { parseBidLimitYen } from "@/lib/bid-limit";
import type { ArchiveRecord } from "@/lib/types";

/** 支払った金額。入札上限と同じ円の整数ルールを使う */
export const parsePaidYen = parseBidLimitYen;

/** 購入日を JST の YYYY-MM-DD にする。空はクリア。不正は "invalid" */
export function parsePurchasedAt(raw: unknown): string | null | "invalid" {
  if (raw == null) return null;
  if (typeof raw !== "string") return "invalid";
  const t = raw.trim();
  if (!t) return null;
  // already a date-only
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    const ms = Date.parse(`${t}T00:00:00+09:00`);
    return Number.isNaN(ms) ? "invalid" : t;
  }
  const ms = Date.parse(t);
  if (Number.isNaN(ms)) return "invalid";
  return jstDateKey(ms);
}

export function jstDateKey(ms: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ms));
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function todayJstDateKey(now = Date.now()): string {
  return jstDateKey(now);
}

export function defaultPaidYen(record: Pick<ArchiveRecord, "finalPriceYen" | "priceYen" | "paidYen">): number | null {
  if (record.paidYen != null && Number.isFinite(record.paidYen)) return record.paidYen;
  const yen = record.finalPriceYen ?? record.priceYen;
  return yen != null && Number.isFinite(yen) && yen > 0 ? Math.round(yen) : null;
}

export type MonthlySpend = {
  yearMonth: string;
  label: string;
  count: number;
  sumYen: number;
};

function monthKeyFromPurchasedAt(purchasedAt: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(purchasedAt)) return purchasedAt.slice(0, 7);
  const ms = Date.parse(purchasedAt);
  if (Number.isNaN(ms)) return null;
  return jstDateKey(ms).slice(0, 7);
}

function monthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split("-");
  const year = Number(y);
  const month = Number(m);
  if (!year || !month) return yearMonth;
  return `${year}年${month}月`;
}

/** 買った記録（支払額があるもの）を、購入日の月ごとに合計する。日付が無いものは「日付なし」 */
export function monthlySpend(records: ReadonlyArray<Pick<ArchiveRecord, "paidYen" | "purchasedAt" | "watchStatus">>): MonthlySpend[] {
  const buckets = new Map<string, MonthlySpend>();
  for (const record of records) {
    if (record.paidYen == null || !Number.isFinite(record.paidYen) || record.paidYen <= 0) continue;
    const key = record.purchasedAt ? monthKeyFromPurchasedAt(record.purchasedAt) ?? "unknown" : "unknown";
    const current = buckets.get(key) ?? {
      yearMonth: key,
      label: key === "unknown" ? "日付なし" : monthLabel(key),
      count: 0,
      sumYen: 0,
    };
    current.count += 1;
    current.sumYen += Math.round(record.paidYen);
    buckets.set(key, current);
  }
  return [...buckets.values()].sort((a, b) => {
    if (a.yearMonth === "unknown") return 1;
    if (b.yearMonth === "unknown") return -1;
    return a.yearMonth < b.yearMonth ? 1 : -1;
  });
}

export function formatMonthlySpendLine(rows: MonthlySpend[], now = Date.now()): string | null {
  if (rows.length === 0) return null;
  const thisMonth = jstDateKey(now).slice(0, 7);
  const current = rows.find((row) => row.yearMonth === thisMonth);
  const total = rows.reduce((sum, row) => sum + row.sumYen, 0);
  const count = rows.reduce((sum, row) => sum + row.count, 0);
  if (current) {
    return `今月の支払い ${formatYen(current.sumYen)}（${current.count}件）／記録の合計 ${formatYen(total)}（${count}件）`;
  }
  return `家計メモの合計 ${formatYen(total)}（${count}件）`;
}

export function formatPurchasedDate(purchasedAt: string | null | undefined): string {
  if (!purchasedAt) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(purchasedAt)) {
    const [y, m, d] = purchasedAt.split("-");
    return `${Number(y)}年${Number(m)}月${Number(d)}日`;
  }
  const ms = Date.parse(purchasedAt);
  if (Number.isNaN(ms)) return purchasedAt;
  const [y, m, d] = jstDateKey(ms).split("-");
  return `${Number(y)}年${Number(m)}月${Number(d)}日`;
}
