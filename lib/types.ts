export type ParsedPhoto = {
  url: string;
  caption: string;
  /** R2 に保存した写真のキー（保存済みのときだけ） */
  key?: string;
};

export type SourceId = "yahoo-auction" | "paypay" | "jmty" | "mercari";
export type PriceKind = "fixed" | "current_bid" | "free";
export type DetailLevel = "full" | "partial";
export type Availability = "live" | "ended" | "unknown";
export type WatchStatus = "watching" | "contacted" | "passed" | "bought";
/** 自分で付けた状態ランク。出品ページの文言から推定することもある */
export type ConditionRank = "new" | "like_new" | "no_visible_damage" | "some_damage" | "damaged" | "junk";

export type PricePoint = {
  at: string;
  priceLabel: string;
  priceYen: number | null;
};

export type MemoEntry = {
  at: string;
  text: string;
};

export type ParsedListing = {
  id: string;
  /** どのサイトか。古い保存データには無い（yahoo-auction 扱い） */
  source?: SourceId;
  priceKind?: PriceKind;
  detailLevel?: DetailLevel;
  sourceUrl: string;
  title: string;
  priceYen: number | null;
  priceLabel: string;
  bidCount: number | null;
  seller: string;
  sellerId: string;
  endTime: string;
  endTimeLabel: string;
  condition: string;
  prefecture: string;
  shipping: string;
  description: string;
  buyNowYen: number | null;
  photos: ParsedPhoto[];
  availability: Availability;
  /** カテゴリ（ジモティーなど） */
  category?: string;
  /** 掲載日時（ISO） */
  postedAt?: string;
};

export type ArchiveRecord = {
  id: string;
  source: SourceId;
  priceKind: PriceKind;
  detailLevel: DetailLevel;
  sourceUrl: string;
  savedAt: string;
  updatedAt: string;
  lastCheckedAt?: string;
  checkAttemptAt?: string;
  /** 連続して取得に失敗した回数（成功または明示的な終了で消す） */
  checkFailCount?: number;
  checkFailKind?: "transient" | "not_found" | "parse_error";
  /** 404/410 を確認した日付（JST YYYY-MM-DD）。別の日に2回以上で終了扱い */
  notFoundDates?: string[];
  availability: Availability;
  title: string;
  priceYen: number | null;
  priceLabel: string;
  priceHistory?: PricePoint[];
  bidCount: number | null;
  seller: string;
  sellerId: string;
  endTime: string;
  endTimeLabel: string;
  /** 終了を検知または記録した日時（ISO） */
  endedAt?: string;
  /** 終了時点の最終価格（落札価格など） */
  finalPriceYen?: number | null;
  finalPriceLabel?: string;
  condition: string;
  prefecture: string;
  shipping: string;
  description: string;
  buyNowYen: number | null;
  photos: ParsedPhoto[];
  category?: string;
  postedAt?: string;
  memo: string;
  memoEntries?: MemoEntry[];
  favorite?: boolean;
  watchStatus?: WatchStatus;
  /** 自分で付けたタグ（古い保存データには無い） */
  tags?: string[];
  /** 自分で書いた入札上限（円）。無い・古い保存データは未設定 */
  bidLimitYen?: number;
  /** この出品だけの「○円以上下がったときだけLINE通知」（円。無いときは共通設定） */
  notifyMinDropYen?: number;
  /** この値段まで下がったら、朝のLINEの1通に載せる（円。無い・古い保存データは未設定） */
  targetPriceYen?: number;
  /** 自分で付けた状態ランク。無いときは condition の文言から推定する */
  conditionRank?: ConditionRank;
  /** 実際に支払った金額（円）。家計メモ用。無い・古い保存データは未設定 */
  paidYen?: number;
  /** 買った日（JST の YYYY-MM-DD）。無い・古い保存データは未設定 */
  purchasedAt?: string;
};

export type ParseResult =
  | { status: "ok"; listing: ParsedListing }
  | { status: "ended"; listing: ParsedListing }
  | { status: "error"; message: string };
