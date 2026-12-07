import { detectEndingSoonEvent, eventsToQueue, folderFromRecordPath, getNotifySettings, isBoughtListing, queueEventsForPath, sendDigests, type DigestReport, type NotifySettings } from "@/lib/notify";
import { checkDue, priceHistoryAfter } from "@/lib/price-history";
import { classifyFetchOutcome, confirmNotFoundEnded, jstDateKey, type CheckOutcome } from "@/lib/check-failure";
import { fetchListing } from "@/lib/sources";
import { listAllStoredRecords, writeStoredRecord } from "@/lib/store";
import type { ArchiveRecord, ParsedListing } from "@/lib/types";

const DEFAULT_LIMIT = 20;

/** 「落札・購入した」は外部へ取りに行かない。終了判定のロジック自体は変えない */
export function isDueForDailyCheck(
  record: Pick<ArchiveRecord, "availability" | "lastCheckedAt" | "checkAttemptAt" | "watchStatus">,
  nowMs = Date.now(),
): boolean {
  if (isBoughtListing(record)) return false;
  return checkDue(record, nowMs);
}



/** 取得した最新情報を取り込み、終了を検知したときは最終（落札）価格と終了日時を自動記録する */
export function applyRefreshResult(
  record: ArchiveRecord,
  listing: ParsedListing,
  nowIso: string,
): ArchiveRecord {
  const priceLabel = listing.priceLabel && listing.priceLabel !== "—" ? listing.priceLabel : record.priceLabel;
  const priceYen = listing.priceYen ?? record.priceYen;
  const priceHistory = priceHistoryAfter(record, priceLabel, priceYen, nowIso);
  const isEnded = listing.availability === "ended";
  const endedAt = isEnded ? record.endedAt || listing.endTime || record.endTime || nowIso : record.endedAt;
  const finalPriceYen = isEnded ? priceYen ?? record.finalPriceYen ?? null : record.finalPriceYen;
  const finalPriceLabel = isEnded
    ? priceLabel && priceLabel !== "—"
      ? priceLabel
      : record.finalPriceLabel || record.priceLabel
    : record.finalPriceLabel;
  return {
    ...record,
    updatedAt: nowIso,
    lastCheckedAt: nowIso,
    checkAttemptAt: nowIso,
    availability: listing.availability,
    priceLabel,
    priceYen,
    priceHistory,
    bidCount: listing.bidCount ?? record.bidCount,
    buyNowYen: listing.buyNowYen ?? record.buyNowYen,
    endTime: listing.endTime || record.endTime,
    endTimeLabel: listing.endTimeLabel || record.endTimeLabel,
    ...(endedAt ? { endedAt } : {}),
    ...(finalPriceYen !== undefined ? { finalPriceYen } : {}),
    ...(finalPriceLabel ? { finalPriceLabel } : {}),
  };
}

function clearCheckFails<T extends ArchiveRecord>(record: T): T {
  const next = { ...record };
  delete next.checkFailCount;
  delete next.checkFailKind;
  delete next.notFoundDates;
  return next;
}

/** 取得結果を保存データに反映する。一時的な失敗では終了にしない */
export function applyCheckOutcome(record: ArchiveRecord, outcome: CheckOutcome, nowIso: string): ArchiveRecord {
  if (outcome.kind === "ok" || outcome.kind === "ended") {
    return clearCheckFails(applyRefreshResult(record, outcome.listing, nowIso));
  }
  if (outcome.kind === "not_found") {
    const { dates, ended } = confirmNotFoundEnded(record.notFoundDates, jstDateKey(nowIso));
    if (ended) {
      const next = clearCheckFails({
        ...record,
        updatedAt: nowIso,
        lastCheckedAt: nowIso,
        checkAttemptAt: nowIso,
        availability: "ended",
        endedAt: record.endedAt || nowIso,
        finalPriceYen: record.finalPriceYen ?? record.priceYen ?? null,
        finalPriceLabel: record.finalPriceLabel || record.priceLabel,
      });
      next.notFoundDates = dates;
      return next;
    }
    return {
      ...record,
      checkAttemptAt: nowIso,
      checkFailCount: (record.checkFailCount ?? 0) + 1,
      checkFailKind: "not_found",
      notFoundDates: dates,
    };
  }
  return {
    ...record,
    checkAttemptAt: nowIso,
    checkFailCount: (record.checkFailCount ?? 0) + 1,
    checkFailKind: outcome.kind,
  };
}

export async function refreshStoredListing(record: ArchiveRecord, nowIso = new Date().toISOString()): Promise<ArchiveRecord> {
  if (!record.sourceUrl || !/^https?:\/\//i.test(record.sourceUrl)) {
    return record;
  }
  try {
    const out = await fetchListing(record.sourceUrl);
    return applyCheckOutcome(record, classifyFetchOutcome(out), nowIso);
  } catch {
    return applyCheckOutcome(record, { kind: "transient", httpStatus: 0 }, nowIso);
  }
}

export type DailyCheckReport = {
  scanned: number;
  checked: number;
  priceChanged: number;
  endedDetected: number;
  failed: number;
  digest?: DigestReport;
};

export async function runDailyCheck(limit = DEFAULT_LIMIT, opts?: { baseUrl?: string }): Promise<DailyCheckReport> {
  const all = await listAllStoredRecords();
  const nowMs = Date.now();
  const due = all
    .filter(({ record }) => isDueForDailyCheck(record, nowMs))
    .sort((a, b) => {
      const ta = Date.parse(a.record.checkAttemptAt || a.record.lastCheckedAt || a.record.savedAt || "1970-01-01");
      const tb = Date.parse(b.record.checkAttemptAt || b.record.lastCheckedAt || b.record.savedAt || "1970-01-01");
      return ta - tb;
    })
    .slice(0, limit);

  let priceChanged = 0;
  let endedDetected = 0;
  let failed = 0;
  const settingsCache = new Map<string, NotifySettings>();

  for (const item of due) {
    const before = item.record;
    const nowIso = new Date().toISOString();
    const after = await refreshStoredListing(before, nowIso);
    if (after.lastCheckedAt !== nowIso) {
      failed += 1;
    } else {
      if ((after.priceHistory?.length ?? 0) > (before.priceHistory?.length ?? 0)) priceChanged += 1;
      if (before.availability !== "ended" && after.availability === "ended") endedDetected += 1;
      const events = eventsToQueue(before, after, nowIso);
      const folder = folderFromRecordPath(item.pathKey);
      if (folder && after.favorite && !isBoughtListing(after) && after.availability !== "ended" && after.endTime) {
        let userSettings = settingsCache.get(folder);
        if (!userSettings) {
          userSettings = await getNotifySettings(folder);
          settingsCache.set(folder, userSettings);
        }
        const endingSoon = detectEndingSoonEvent(after, userSettings.remindEndingHours, Date.parse(nowIso));
        if (endingSoon) events.push(endingSoon);
      }
      if (events.length > 0) await queueEventsForPath(item.pathKey, events);
    }
    await writeStoredRecord(item.pathKey, after);
  }

  const baseUrl =
    opts?.baseUrl ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://oku-bice.vercel.app");
  const digest = await sendDigests({ baseUrl });

  return {
    scanned: all.length,
    checked: due.length,
    priceChanged,
    endedDetected,
    failed,
    digest,
  };
}
