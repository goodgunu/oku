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
