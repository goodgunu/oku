/** まとめて保存するとき、一度に送る件数の上限。API の入力は 1 件ずつ `{ url }` のままにする */
export const BULK_SAVE_LIMIT = 5;

const URL_RE = /https?:\/\/[^\s,、<>"'）】]+/gi;

function stripTrailing(url: string): string {
  return url.replace(/[).,、。」』】]+$/g, "");
}

/** 欄に貼られた文字列から、保存に使う URL を重複なく取り出す */
export function extractListingUrls(input: string): string[] {
  const text = input.trim();
  if (!text) return [];
  const matches = text.match(URL_RE);
  const candidates = matches?.map((item) => stripTrailing(item.trim())) ?? [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const url of candidates) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  return urls;
}

export function capBulkUrls(urls: readonly string[], limit = BULK_SAVE_LIMIT): { urls: string[]; omitted: number } {
  if (urls.length <= limit) return { urls: [...urls], omitted: 0 };
  return { urls: urls.slice(0, limit), omitted: urls.length - limit };
}

export type BulkSaveCounts = {
  saved: number;
  updated: number;
  failed: number;
  omitted: number;
};

export function formatBulkSaveSummary(counts: BulkSaveCounts): string {
  const parts: string[] = [];
  if (counts.saved > 0) parts.push(`${counts.saved}件を保存しました`);
  if (counts.updated > 0) parts.push(`${counts.updated}件はすでに保存してありました。内容を更新しました`);
  if (counts.failed > 0) parts.push(`${counts.failed}件は保存できませんでした`);
  if (counts.omitted > 0) {
    parts.push(`一度に保存できるのは${BULK_SAVE_LIMIT}件までなので、残りの${counts.omitted}件は次に貼ってください`);
  }
  return parts.join("。") + (parts.length > 0 ? "。" : "");
}
