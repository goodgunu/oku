import type { FetchOutcome } from "@/lib/sources/types";
import type { ParsedListing } from "@/lib/types";

/** JST の日付（YYYY-MM-DD）。404 が別の日に繰り返されたかの判定に使う */
export function jstDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function isTransientHttpStatus(status: number): boolean {
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

export function isNotFoundStatus(status: number): boolean {
  return status === 404 || status === 410;
}

export type CheckOutcome =
  | { kind: "ok"; listing: ParsedListing }
  | { kind: "ended"; listing: ParsedListing }
  | { kind: "transient"; httpStatus: number; message?: string }
  | { kind: "not_found"; httpStatus: number }
  | { kind: "parse_error"; httpStatus: number; message?: string };

/** 取得結果を、成功 / 明示的な終了 / 一時的な失敗 / 404 / 解析失敗に分ける */
export function classifyFetchOutcome(out: Pick<FetchOutcome, "parsed" | "httpStatus">): CheckOutcome {
  const { parsed, httpStatus } = out;
  if (isTransientHttpStatus(httpStatus)) {
    return { kind: "transient", httpStatus, message: parsed.status === "error" ? parsed.message : undefined };
  }
  if (isNotFoundStatus(httpStatus)) {
    return { kind: "not_found", httpStatus };
  }
  if (parsed.status === "ended") return { kind: "ended", listing: parsed.listing };
  if (parsed.status === "ok") return { kind: "ok", listing: parsed.listing };
  return { kind: "parse_error", httpStatus, message: parsed.message };
}

/** 404 を記録し、別の日に2回以上なら終了として扱ってよい */
export function confirmNotFoundEnded(existingDates: string[] | undefined, todayJst: string, minDays = 2): {
  dates: string[];
  ended: boolean;
} {
  const dates = [...(existingDates ?? [])];
  if (todayJst && !dates.includes(todayJst)) dates.push(todayJst);
  return { dates, ended: dates.length >= minDays };
}
