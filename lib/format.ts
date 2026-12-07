export function formatYen(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${Math.round(value).toLocaleString("ja-JP")}円`;
}

export function cleanText(value: string): string {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

export type RemainingTime = {
  label: string;
  /** 残り1時間未満のとき true */
  urgent: boolean;
};

/** 終了時刻（ISO 等）から残り時間ラベルを作る。過去・無効なら null */
export function formatRemainingTime(endTime: string | null | undefined, nowMs: number): RemainingTime | null {
  if (!endTime) return null;
  const endMs = Date.parse(endTime);
  if (Number.isNaN(endMs)) return null;
  const diffMs = endMs - nowMs;
  if (diffMs <= 0) return null;

  const mins = Math.ceil(diffMs / 60_000);
  if (mins < 60) {
    return { label: `あと${mins}分`, urgent: true };
  }
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) {
    return { label: `あと${hours}時間`, urgent: true };
  }
  const days = Math.floor(hours / 24);
  return { label: `あと${days}日`, urgent: false };
}

/** 終了した出品の価格見出し（ヤフオクで入札ありは「落札価格」、それ以外は「最終価格」） */
export function endedPriceHeading(item: { source?: string; bidCount?: number | null }): string {
  if (item.source === "yahoo-auction" && item.bidCount != null && item.bidCount > 0) {
    return "落札価格";
  }
  return "最終価格";
}

export type ElapsedDays = {
  label: string;
  /** posted: 元ページの掲載開始日から / saved: おくに保存した日から */
  basis: "posted" | "saved";
};

/** 掲載開始日または保存日からの経過日数を返す（掲載開始日が無いときは「保存から○日」で区別） */
export function formatElapsedDays(
  postedAt: string | null | undefined,
  savedAt: string | null | undefined,
  nowMs: number,
): ElapsedDays | null {
  const fromPosted = postedAt ? Date.parse(postedAt) : Number.NaN;
  if (!Number.isNaN(fromPosted)) {
    const days = Math.max(0, Math.floor((nowMs - fromPosted) / 86_400_000));
    return { label: `掲載から${days}日`, basis: "posted" };
  }
  const fromSaved = savedAt ? Date.parse(savedAt) : Number.NaN;
  if (!Number.isNaN(fromSaved)) {
    const days = Math.max(0, Math.floor((nowMs - fromSaved) / 86_400_000));
    return { label: `保存から${days}日`, basis: "saved" };
  }
  return null;
}

/** 終了した出品の終了日表示（endTimeLabel が無ければ endedAt / endTime を日本語日付で整形） */
export function formatEndedDate(item: {
  endTimeLabel?: string | null;
  endedAt?: string | null;
  endTime?: string | null;
}): string | null {
  if (item.endTimeLabel && item.endTimeLabel.trim()) return item.endTimeLabel.trim();
  const raw = item.endedAt || item.endTime;
  if (!raw) return null;
  const ms = Date.parse(raw);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toLocaleDateString("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
  });
}

/** ISO 日時を JST の「M月D日 HH:MM」形式に整形 */
export function formatDateTimeJst(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** レコード一覧から最も新しい巡回成功日時（lastCheckedAt）を返す */
export function latestCheckedAt(
  records: ReadonlyArray<{ lastCheckedAt?: string | null }>,
): { lastCheckedAt: string | null; checkedCount: number } {
  let maxMs = -1;
  let maxIso: string | null = null;
  let checkedCount = 0;
  for (const r of records) {
    if (!r.lastCheckedAt) continue;
    const ms = Date.parse(r.lastCheckedAt);
    if (Number.isNaN(ms)) continue;
    checkedCount += 1;
    if (ms > maxMs) {
      maxMs = ms;
      maxIso = r.lastCheckedAt;
    }
  }
  return { lastCheckedAt: maxIso, checkedCount };
}

export type TimelineStep = {
  kind: "posted" | "saved" | "drop" | "up" | "same" | "ended";
  at: string;
  dateLabel: string;
  title: string;
  priceLabel: string | null;
  deltaLabel: string | null;
};

export type PriceTimeline = {
  steps: TimelineStep[];
  summaryText: string | null;
  diffYen: number | null;
  isEnded: boolean;
};

function shortDateJst(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Date(ms).toLocaleDateString("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
}

/** 保存時・価格変動・終了（落札）を時系列タイムラインにまとめる */
export function buildPriceTimeline(item: {
  source?: string;
  bidCount?: number | null;
  availability: "live" | "ended" | "unknown";
  postedAt?: string | null;
  savedAt: string;
  priceYen: number | null;
  priceLabel: string;
  priceHistory?: ReadonlyArray<{ at: string; priceLabel: string; priceYen: number | null }>;
  endedAt?: string | null;
  endTime?: string | null;
  endTimeLabel?: string | null;
  finalPriceYen?: number | null;
  finalPriceLabel?: string | null;
}): PriceTimeline {
  const steps: TimelineStep[] = [];

  if (item.postedAt && !Number.isNaN(Date.parse(item.postedAt))) {
    steps.push({
      kind: "posted",
      at: item.postedAt,
      dateLabel: shortDateJst(item.postedAt),
      title: "元サイトに掲載",
      priceLabel: null,
      deltaLabel: null,
    });
  }

  const history =
    item.priceHistory && item.priceHistory.length > 0
      ? item.priceHistory
      : item.priceLabel && item.priceLabel !== "—"
        ? [{ at: item.savedAt, priceLabel: item.priceLabel, priceYen: item.priceYen }]
        : [];

  let prevYen: number | null = null;
  let firstYen: number | null = null;
  let firstLabel: string | null = null;

  for (let i = 0; i < history.length; i += 1) {
    const pt = history[i];
    const label = pt.priceLabel && pt.priceLabel !== "—" ? pt.priceLabel : formatYen(pt.priceYen);
    if (i === 0) {
      firstYen = pt.priceYen;
      firstLabel = label;
      steps.push({
        kind: "saved",
        at: pt.at,
        dateLabel: shortDateJst(pt.at),
        title: "おくに保存",
        priceLabel: label,
        deltaLabel: null,
      });
    } else {
      let kind: TimelineStep["kind"] = "same";
      let deltaLabel: string | null = null;
      if (prevYen != null && pt.priceYen != null && pt.priceYen !== prevYen) {
        const diff = pt.priceYen - prevYen;
        kind = diff < 0 ? "drop" : "up";
        deltaLabel = diff < 0 ? `${Math.abs(diff).toLocaleString("ja-JP")}円値下げ` : `+${diff.toLocaleString("ja-JP")}円`;
      }
      steps.push({
        kind,
        at: pt.at,
        dateLabel: shortDateJst(pt.at),
        title: kind === "drop" ? "値下げ" : kind === "up" ? "価格アップ" : "価格確認",
        priceLabel: label,
        deltaLabel,
      });
    }
    if (pt.priceYen != null) prevYen = pt.priceYen;
  }

  const isEnded = item.availability === "ended";
  const endPriceYen = isEnded ? item.finalPriceYen ?? item.priceYen : item.priceYen;
  const endPriceLabel = isEnded
    ? (item.finalPriceLabel && item.finalPriceLabel !== "—" ? item.finalPriceLabel : item.priceLabel) ||
      formatYen(endPriceYen)
    : item.priceLabel || formatYen(endPriceYen);

  if (isEnded) {
    const endedIso = item.endedAt || item.endTime || "";
    const dateLabel = formatEndedDate(item) || "終了日不明";
    let deltaLabel: string | null = null;
    if (firstYen != null && endPriceYen != null && endPriceYen !== firstYen) {
      const diff = endPriceYen - firstYen;
      deltaLabel =
        diff < 0
          ? `保存時から ${Math.abs(diff).toLocaleString("ja-JP")}円ダウン`
          : `保存時から +${diff.toLocaleString("ja-JP")}円`;
    }
    steps.push({
      kind: "ended",
      at: endedIso,
      dateLabel,
      title: `出品終了（${endedPriceHeading(item)}）`,
      priceLabel: endPriceLabel && endPriceLabel !== "—" ? endPriceLabel : null,
      deltaLabel,
    });
  }

  const diffYen = firstYen != null && endPriceYen != null ? endPriceYen - firstYen : null;
  let summaryText: string | null = null;
  if (firstLabel && firstLabel !== "—" && endPriceLabel && endPriceLabel !== "—") {
    const endTag = isEnded ? endedPriceHeading(item) : "現在";
    if (diffYen != null && diffYen !== 0) {
      const diffPart =
        diffYen < 0 ? `-${Math.abs(diffYen).toLocaleString("ja-JP")}円` : `+${diffYen.toLocaleString("ja-JP")}円`;
      summaryText = `保存時 ${firstLabel} → ${endTag} ${endPriceLabel}（${diffPart}）`;
    } else if (isEnded) {
      summaryText = `保存時 ${firstLabel} → ${endTag} ${endPriceLabel}（変動なし）`;
    }
  }

  return { steps, summaryText, diffYen, isEnded };
}

/** 詳細・一覧で使う終了の言い方。記録は残っていることを添える */
export const ENDED_STATUS_LABEL = "掲載終了（記録は残っています）";

/** ISO 日時を JST の「YYYY年M月D日 HH:MM」（日本時間）で出す。title 属性向け */
export function formatDateTimeJstExact(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year")}年${pick("month")}月${pick("day")}日 ${pick("hour")}:${pick("minute")}（日本時間）`;
}

export type RelativeTime = {
  label: string;
  exact: string;
  iso: string;
};

/** 相対の言い方（3日前など）。exact は正確な日本時間。30日以上は日付そのもの */
export function formatRelativeTime(iso: string | null | undefined, nowMs: number): RelativeTime | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const exact = formatDateTimeJstExact(iso);
  if (!exact) return null;
  const diff = nowMs - ms;
  const future = diff < 0;
  const abs = Math.abs(diff);
  const minutes = Math.floor(abs / 60_000);
  const hours = Math.floor(abs / 3_600_000);
  const days = Math.floor(abs / 86_400_000);
  let label: string;
  if (minutes < 1) label = future ? "まもなく" : "たった今";
  else if (minutes < 60) label = future ? `あと${minutes}分` : `${minutes}分前`;
  else if (hours < 24) label = future ? `あと${hours}時間` : `${hours}時間前`;
  else if (days < 30) label = future ? `あと${days}日` : `${days}日前`;
  else label = exact.replace("（日本時間）", "").trim();
  return { label, exact, iso };
}
