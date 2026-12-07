import { extractListingUrl } from "@/lib/sources";

/** Android の共有メニュー（Web Share Target）から来る GET パラメータ */
export type ShareTargetParams = {
  title?: string | string[];
  text?: string | string[];
  url?: string | string[];
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? "").trim();
  return (value ?? "").trim();
}

/**
 * 共有された title / text / url から、対応サイトの出品URLを1件取り出す。
 * Android はページURLを `url` に入れることも、本文の `text` に混ぜて送ることもある。
 * 新しい外部取得はせず、既存の extractListingUrl だけを使う。
 */
export function sharedListingUrl(params: ShareTargetParams): string | null {
  const url = firstString(params.url);
  const text = firstString(params.text);
  const title = firstString(params.title);
  for (const candidate of [url, text, title]) {
    const hit = extractListingUrl(candidate);
    if (hit) return hit.canonicalUrl;
  }
  const combined = [url, text, title].filter(Boolean).join("\n");
  return extractListingUrl(combined)?.canonicalUrl ?? null;
}
