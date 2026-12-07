/** 出品ごとの「○円以上下がったときだけ通知」。0=すべての値下げ。未設定=共通の設定に従う */
export const LISTING_MIN_DROP_OPTIONS = [0, 500, 1000, 3000, 5000] as const;
const MAX_YEN = 10_000_000;

export function sanitizeNotifyMinDropYen(input: unknown): number | undefined {
  if (typeof input !== "number" || !Number.isFinite(input)) return undefined;
  const yen = Math.round(input);
  return yen >= 0 && yen <= MAX_YEN ? yen : undefined;
}

/** 出品ごとの設定があればそれ、なければ共通の設定 */
export function effectiveMinDropYen(listingMinDropYen: unknown, prefs: { minDropYen: number }): number {
  return sanitizeNotifyMinDropYen(listingMinDropYen) ?? prefs.minDropYen;
}

export function listingMinDropLabel(yen: number): string {
  return yen === 0 ? "すべて" : `${yen.toLocaleString("ja-JP")}円以上`;
}
