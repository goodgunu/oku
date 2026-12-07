import { endedPriceHeading, formatYen } from "@/lib/format";
import type { ArchiveRecord, PricePoint } from "@/lib/types";

const MAX_POINTS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

function hasPrice(priceLabel: string, priceYen: number | null): boolean {
  return Boolean((priceLabel && priceLabel !== "—") || priceYen != null);
}

function seedFromRecord(existing?: ArchiveRecord | null): PricePoint[] {
  if (!existing) return [];
  if (existing.priceHistory?.length) return existing.priceHistory.slice(-MAX_POINTS);
  if (!hasPrice(existing.priceLabel, existing.priceYen)) return [];
  return [
    {
      at: existing.savedAt || existing.updatedAt,
      priceLabel: existing.priceLabel,
      priceYen: existing.priceYen,
    },
  ];
}

export function priceHistoryAfter(
  existing: ArchiveRecord | null | undefined,
  priceLabel: string,
  priceYen: number | null,
  now: string,
): PricePoint[] {
  const history = seedFromRecord(existing);
  if (!hasPrice(priceLabel, priceYen)) return history;
  const last = history[history.length - 1];
  if (last && last.priceLabel === priceLabel && last.priceYen === priceYen) {
    return history;
  }
  return [...history, { at: now, priceLabel, priceYen }].slice(-MAX_POINTS);
}

export type SinceSaveSource = Pick<
  ArchiveRecord,
  "priceHistory" | "priceLabel" | "priceYen" | "availability" | "finalPriceYen" | "finalPriceLabel" | "source" | "bidCount"
>;

export type SinceSave = {
  firstYen: number;
  lastYen: number;
  /** いま（または終了時）の価格 − 保存時の価格。マイナスなら安くなった */
  deltaYen: number;
  firstLabel: string;
  lastLabel: string;
  latestHeading: string;
};

/** 保存時の最初の価格と、いま（終了なら最終価格）の差額 */
export function sinceSave(record: SinceSaveSource): SinceSave | null {
  const points = (record.priceHistory ?? []).filter((p) => p.priceYen != null);
  if (points.length === 0) return null;
  const first = points[0];
  if (first.priceYen == null) return null;

  const isEnded = record.availability === "ended";
  let lastYen = isEnded ? record.finalPriceYen ?? record.priceYen : record.priceYen;
  let lastLabel = isEnded ? record.finalPriceLabel || record.priceLabel : record.priceLabel;
  if (lastYen == null) {
    const last = points[points.length - 1];
    lastYen = last.priceYen;
    lastLabel = last.priceLabel;
  }
  if (lastYen == null) return null;

  const firstLabel = first.priceLabel && first.priceLabel !== "—" ? first.priceLabel : formatYen(first.priceYen);
  const toLabel = lastLabel && lastLabel !== "—" ? lastLabel : formatYen(lastYen);
  return {
    firstYen: first.priceYen,
    lastYen,
    deltaYen: lastYen - first.priceYen,
    firstLabel,
    lastLabel: toLabel,
    latestHeading: isEnded ? endedPriceHeading(record) : "いま",
  };
}

export function formatSinceSaveLabel(deltaYen: number): string | null {
  if (deltaYen === 0) return null;
  const abs = formatYen(Math.abs(deltaYen));
  return deltaYen < 0 ? `保存時から ${abs}安い` : `保存時から ${abs}高い`;
}

export function formatSinceSaveDetail(change: SinceSave): string {
  if (change.deltaYen === 0) {
    return `保存時 ${change.firstLabel} → ${change.latestHeading} ${change.lastLabel}（変動なし）`;
  }
  const sign = change.deltaYen < 0 ? "−" : "+";
  return `保存時 ${change.firstLabel} → ${change.latestHeading} ${change.lastLabel}（${sign}${formatYen(Math.abs(change.deltaYen))}）`;
}

export type PriceChange = {
  direction: "down" | "up";
  deltaYen: number;
  deltaText: string;
  fromText: string;
  toText: string;
  sinceSaveLabel: string;
  sinceSaveDetail: string;
};

export function priceChange(record: SinceSaveSource): PriceChange | null {
  const change = sinceSave(record);
  if (!change || change.deltaYen === 0) return null;
  const direction = change.deltaYen < 0 ? "down" : "up";
  const abs = Math.abs(change.deltaYen);
  return {
    direction,
    deltaYen: change.deltaYen,
    deltaText: `${abs.toLocaleString("ja-JP")}円${direction === "down" ? "値下げ" : "アップ"}`,
    fromText: change.firstLabel,
    toText: change.lastLabel,
    sinceSaveLabel: formatSinceSaveLabel(change.deltaYen)!,
    sinceSaveDetail: formatSinceSaveDetail(change),
  };
}


export type SavingsSinceSave = {
  droppedCount: number;
  savedYen: number;
  roseCount: number;
  roseYen: number;
};

/** 表示中の出品について、保存時から安くなった（高くなった）合計 */
export function savingsSinceSave(items: ReadonlyArray<SinceSaveSource>): SavingsSinceSave {
  let droppedCount = 0;
  let savedYen = 0;
  let roseCount = 0;
  let roseYen = 0;
  for (const item of items) {
    const change = sinceSave(item);
    if (!change) continue;
    if (change.deltaYen < 0) {
      droppedCount += 1;
      savedYen += -change.deltaYen;
    } else if (change.deltaYen > 0) {
      roseCount += 1;
      roseYen += change.deltaYen;
    }
  }
  return { droppedCount, savedYen, roseCount, roseYen };
}

export function formatSavingsSinceSave(summary: SavingsSinceSave): string | null {
  const parts: string[] = [];
  if (summary.droppedCount > 0) {
    parts.push(`保存時から ${summary.droppedCount}件で合計 ${formatYen(summary.savedYen)}安くなっています`);
  }
  if (summary.roseCount > 0) {
    parts.push(`${summary.roseCount}件は合計 ${formatYen(summary.roseYen)}高くなっています`);
  }
  return parts.length > 0 ? parts.join(" ／ ") : null;
}

export function checkDue(record: Pick<ArchiveRecord, "availability" | "lastCheckedAt" | "checkAttemptAt">, nowMs = Date.now()): boolean {
  if (record.availability === "ended") return false;
  const stamp = record.checkAttemptAt || record.lastCheckedAt;
  if (!stamp) return true;
  const lastMs = Date.parse(stamp);
  if (Number.isNaN(lastMs)) return true;
  return nowMs - lastMs >= 20 * 60 * 60 * 1000 && nowMs - lastMs <= 365 * DAY_MS;
}
