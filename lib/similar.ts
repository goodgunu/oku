import { buildWatchSearchLinks } from "@/lib/watchlist-shared";
import type { ArchiveRecord, SourceId } from "@/lib/types";

/** タイトルの検索に役立たない言葉（宣伝文句・状態・配送など） */
const NOISE_WORDS = [
  "送料無料",
  "送料込み",
  "送料込",
  "匿名配送",
  "即日発送",
  "即決",
  "1円スタート",
  "1円",
  "超美品",
  "極美品",
  "美品",
  "良品",
  "中古品",
  "中古",
  "新品未使用",
  "新品",
  "未使用品",
  "未使用",
  "未開封",
  "希少",
  "レア",
  "激安",
  "格安",
  "早い者勝ち",
  "値下げ",
  "値下げ中",
  "大特価",
  "限定",
  "おまけ付き",
  "おまけ",
  "まとめ売り",
  "現状品",
  "ジャンク",
  "動作確認済み",
  "動作品",
  "人気",
  "最終値下げ",
  "お値下げ",
  "セール",
  "sale",
  "free",
  "ship",
];
const NOISE_SET = new Set(NOISE_WORDS.map((w) => w.toLowerCase()));
// 長い言葉から順に消す（「新品未使用」を「新品」より先に）
const NOISE_SORTED = [...NOISE_WORDS].sort((a, b) => b.length - a.length);

const SEPARATORS = /[\s\u3000【】\[\]［］()（）「」『』<>＜＞〈〉《》{}｛｝/／|｜・,，、。.!！?？★☆♪♡♥◆◇■□●○◎※＊*＋+~〜～=＝:：;；#＃"'“”‘’…]+/;

function normalizeTitle(title: string): string {
  return title.normalize("NFKC");
}

/** タイトルから意味のある言葉を、出てきた順に重複なしで取り出す */
export function titleTokens(title: string): string[] {
  let text = normalizeTitle(title || "");
  for (const w of NOISE_SORTED) {
    text = text.split(new RegExp(escapeRegExp(w), "gi")).join(" ");
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(SEPARATORS)) {
    const token = raw.replace(/^[-_]+|[-_]+$/g, "").trim();
    if (!token) continue;
    const key = token.toLowerCase();
    if (NOISE_SET.has(key)) continue;
    // 1文字だけの言葉や、数字だけで短いもの（「1」「12」）は外す
    if ([...token].length < 2) continue;
    if (/^\d{1,2}$/.test(token)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(token);
  }
  return out;
}

/** 似た出品を探すための検索語（先頭の数語だけ） */
export function similarSearchQuery(title: string, maxTokens = 4): string {
  return titleTokens(title).slice(0, maxTokens).join(" ");
}

/** 同じサイトで似た出品を探す検索ページのURL。検索語が作れないときは null */
export function similarSearchUrl(record: Pick<ArchiveRecord, "title" | "source">): string | null {
  const query = similarSearchQuery(record.title);
  if (!query) return null;
  const source: SourceId = record.source || "yahoo-auction";
  const [link] = buildWatchSearchLinks({ kind: "keyword", query, source });
  return link?.url ?? null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type MarketEstimate = {
  medianYen: number;
  minYen: number;
  maxYen: number;
  count: number;
};

type MarketRecord = Pick<
  ArchiveRecord,
  "id" | "title" | "category" | "availability" | "endTime" | "finalPriceYen" | "priceYen"
>;

function endedPrice(r: MarketRecord, now: number): number | null {
  const ended = r.availability === "ended" || (r.endTime ? Date.parse(r.endTime) <= now : false);
  if (!ended) return null;
  const price = r.finalPriceYen ?? r.priceYen;
  return typeof price === "number" && Number.isFinite(price) && price > 0 ? price : null;
}

/**
 * 2つの出品が似ているか。
 * タイトルの意味のある言葉が2つ以上同じ、または
 * カテゴリが同じでタイトルの言葉が1つ以上同じなら「似ている」とみなす。
 */
export function isSimilarListing(
  a: Pick<ArchiveRecord, "title" | "category">,
  b: Pick<ArchiveRecord, "title" | "category">,
): boolean {
  const ta = new Set(titleTokens(a.title).map((t) => t.toLowerCase()));
  let shared = 0;
  for (const t of titleTokens(b.title)) if (ta.has(t.toLowerCase())) shared++;
  if (shared >= 2) return true;
  const ca = (a.category || "").trim();
  return shared >= 1 && ca !== "" && ca === (b.category || "").trim();
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** 自分の保存履歴（終了済みで価格があるもの）から、似た出品の相場の目安を出す。3件未満なら null */
export function marketEstimate(
  target: Pick<ArchiveRecord, "id" | "title" | "category">,
  records: MarketRecord[],
  now: number = Date.now(),
  minCount = 3,
): MarketEstimate | null {
  const prices: number[] = [];
  for (const r of records) {
    if (r.id === target.id) continue;
    const price = endedPrice(r, now);
    if (price == null) continue;
    if (!isSimilarListing(target, r)) continue;
    prices.push(price);
  }
  if (prices.length < minCount) return null;
  prices.sort((x, y) => x - y);
  return { medianYen: median(prices), minYen: prices[0], maxYen: prices[prices.length - 1], count: prices.length };
}

export function sharedTitleTokenCount(
  a: Pick<ArchiveRecord, "title">,
  b: Pick<ArchiveRecord, "title">,
): number {
  const ta = new Set(titleTokens(a.title).map((token) => token.toLowerCase()));
  let shared = 0;
  for (const token of titleTokens(b.title)) {
    if (ta.has(token.toLowerCase())) shared += 1;
  }
  return shared;
}

export type AlternativeCandidate = {
  id: string;
  title: string;
  priceYen: number | null;
  priceLabel: string;
  source: SourceId;
};

type AlternativeSource = Pick<ArchiveRecord, "id" | "title" | "category" | "availability" | "priceYen" | "priceLabel" | "source">;

/**
 * 掲載が終わった出品の代わりに、自分の保存分から出品中の似たものを探す。
 * ほかのサイトからは取ってこない。
 */
export function alternativeCandidates(
  target: Pick<ArchiveRecord, "id" | "title" | "category">,
  records: ReadonlyArray<AlternativeSource>,
  limit = 5,
): AlternativeCandidate[] {
  const found: Array<AlternativeCandidate & { shared: number }> = [];
  for (const record of records) {
    if (record.id === target.id) continue;
    if (record.availability === "ended") continue;
    if (!isSimilarListing(target, record)) continue;
    found.push({
      id: record.id,
      title: record.title,
      priceYen: record.priceYen,
      priceLabel: record.priceLabel,
      source: record.source,
      shared: sharedTitleTokenCount(target, record),
    });
  }
  found.sort((a, b) => {
    if (b.shared !== a.shared) return b.shared - a.shared;
    const pa = a.priceYen;
    const pb = b.priceYen;
    if (pa != null && pb != null && pa !== pb) return pa - pb;
    if (pa != null && pb == null) return -1;
    if (pa == null && pb != null) return 1;
    return 0;
  });
  return found.slice(0, limit).map((row) => ({
    id: row.id,
    title: row.title,
    priceYen: row.priceYen,
    priceLabel: row.priceLabel,
    source: row.source,
  }));
}
