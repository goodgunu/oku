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
    return { label: `あと${hours}時間`, urgent: false };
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
