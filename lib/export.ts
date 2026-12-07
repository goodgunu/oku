import { endedPriceHeading, formatDateTimeJst, formatElapsedDays, formatEndedDate, formatYen } from "@/lib/format";
import { sourceLabel } from "@/lib/source-labels";
import { conditionRankLabel, effectiveConditionRank } from "@/lib/condition-rank";
import { formatPurchasedDate } from "@/lib/purchase";
import type { ArchiveRecord, WatchStatus } from "@/lib/types";

const WATCH_LABELS: Record<WatchStatus, string> = {
  watching: "検討中",
  contacted: "質問・入札中",
  passed: "見送り",
  bought: "購入済み",
};

function availabilityLabel(value: ArchiveRecord["availability"]): string {
  if (value === "live") return "出品中";
  if (value === "ended") return "終了";
  return "不明";
}

function csvCell(value: string | number | null | undefined): string {
  let raw = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(raw)) {
    raw = `'${raw}`;
  }
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function jstDateOnly(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  return new Date(ms).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
}

/** 保存した出品一覧を UTF-8 BOM 付き CSV に変換する（Excel で文字化けしにくい形式） */
export function buildListingsCsv(records: ReadonlyArray<ArchiveRecord>): string {
  const header = [
    "ID",
    "サイト",
    "状態",
    "タイトル",
    "現在価格",
    "終了・落札価格",
    "入札数",
    "出品者",
    "出品地域",
    "保存日",
    "掲載日",
    "終了日",
    "最終巡回チェック",
    "検討ステータス",
    "状態ランク",
    "支払額",
    "購入日",
    "お気に入り",
    "メモ",
    "タグ",
    "元URL",
    "写真枚数",
  ];
  const rows = [header.map(csvCell).join(",")];

  for (const item of records) {
    const endedPrice =
      item.availability === "ended"
        ? item.finalPriceLabel || formatYen(item.finalPriceYen ?? item.priceYen)
        : "";
    const endedDate = item.availability === "ended" ? formatEndedDate(item) ?? "" : "";
    const memoText = [
      item.memo?.trim() || "",
      ...(item.memoEntries ?? []).map((m) => m.text.trim()).filter(Boolean),
    ]
      .filter(Boolean)
      .join(" / ");

    rows.push(
      [
        item.id,
        sourceLabel(item.source),
        availabilityLabel(item.availability),
        item.title,
        item.priceLabel || formatYen(item.priceYen),
        endedPrice,
        item.bidCount != null ? item.bidCount : "",
        item.seller || "",
        item.prefecture || "",
        jstDateOnly(item.savedAt),
        jstDateOnly(item.postedAt),
        endedDate,
        formatDateTimeJst(item.lastCheckedAt) ?? "",
        WATCH_LABELS[item.watchStatus || "watching"],
        conditionRankLabel(effectiveConditionRank(item)),
        item.paidYen != null ? item.paidYen : "",
        item.purchasedAt ? formatPurchasedDate(item.purchasedAt) : "",
        item.favorite ? "★" : "",
        memoText,
        (item.tags ?? []).join(" / "),
        item.sourceUrl,
        item.photos?.length ?? 0,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return `\uFEFF${rows.join("\r\n")}\r\n`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** ブラウザの「印刷 / PDFとして保存」でそのまま持ち出せるまとめHTMLを生成する */
export function buildPrintableHtml(records: ReadonlyArray<ArchiveRecord>, nowIso = new Date().toISOString()): string {
  const nowMs = Date.parse(nowIso) || Date.now();
  const exportedLabel = formatDateTimeJst(nowIso) ?? nowIso;

  const cards = records
    .map((item) => {
      const isEnded = item.availability === "ended";
      const priceHeading = isEnded ? endedPriceHeading(item) : item.priceKind === "current_bid" ? "現在価格" : "価格";
      const priceValue = isEnded
        ? item.finalPriceLabel || formatYen(item.finalPriceYen ?? item.priceYen)
        : item.priceLabel || formatYen(item.priceYen);
      const endedDate = isEnded ? formatEndedDate(item) : null;
      const elapsed = formatElapsedDays(item.postedAt, item.savedAt, nowMs);
      const firstPhoto = item.photos?.[0];
      const thumbSrc = firstPhoto?.key ? `/api/photo/${encodeURIComponent(item.id)}/0` : firstPhoto?.url || "";
      const memoText = [
        item.memo?.trim() || "",
        ...(item.memoEntries ?? []).map((m) => m.text.trim()).filter(Boolean),
      ]
        .filter(Boolean)
        .join(" / ");

      return `
        <article class="card">
          <div class="card-row">
            ${
              thumbSrc
                ? `<img class="thumb" src="${escapeHtml(thumbSrc)}" alt="" />`
                : `<div class="thumb thumb-empty">写真なし</div>`
            }
            <div class="body">
              <div class="badges">
                <span class="badge ${isEnded ? "badge-ended" : "badge-live"}">${escapeHtml(availabilityLabel(item.availability))}</span>
                <span class="badge">${escapeHtml(sourceLabel(item.source))}</span>
                ${elapsed ? `<span class="badge">${escapeHtml(elapsed.label)}</span>` : ""}
                ${item.favorite ? `<span class="badge badge-fav">お気に入り</span>` : ""}
                <span class="badge">${escapeHtml(WATCH_LABELS[item.watchStatus || "watching"])}</span>
                ${effectiveConditionRank(item) ? `<span class="badge">${escapeHtml(conditionRankLabel(effectiveConditionRank(item)))}</span>` : ""}
              </div>
              <h2>${escapeHtml(item.title)}</h2>
              <p class="price">${escapeHtml(priceHeading)}：<strong>${escapeHtml(priceValue)}</strong>${endedDate ? ` <span class="muted">（終了日 ${escapeHtml(endedDate)}）</span>` : ""}</p>
              <p class="meta">保存日：${escapeHtml(jstDateOnly(item.savedAt) || "—")}${item.seller ? ` ／ 出品者：${escapeHtml(item.seller)}` : ""}${item.bidCount != null ? ` ／ 入札：${item.bidCount}件` : ""}</p>
              ${item.paidYen != null ? `<p class="memo">家計メモ：${escapeHtml(formatYen(item.paidYen))}${item.purchasedAt ? `（${escapeHtml(formatPurchasedDate(item.purchasedAt))}）` : ""}</p>` : ""}
              ${memoText ? `<p class="memo">メモ：${escapeHtml(memoText)}</p>` : ""}
              ${(item.tags ?? []).length ? `<p class="memo">タグ：${escapeHtml((item.tags ?? []).map((t) => "#" + t).join(" "))}</p>` : ""}
              <p class="url">${escapeHtml(item.sourceUrl)}</p>
            </div>
          </div>
        </article>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>おく 保存データまとめ（${records.length}件）</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", sans-serif; color: #1c1917; background: #fafaf9; margin: 0; padding: 24px; }
    .wrap { max-width: 820px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 3px solid #ffdc00; padding-bottom: 12px; margin-bottom: 20px; }
    h1 { font-size: 20px; margin: 0; }
    .sub { font-size: 12px; color: #57534e; margin: 4px 0 0; }
    .print-btn { background: #ffdc00; color: #000; border: 0; border-radius: 999px; padding: 10px 18px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .card { background: #fff; border: 1px solid #e7e5e4; border-radius: 12px; padding: 14px; margin-bottom: 12px; break-inside: avoid; }
    .card-row { display: flex; gap: 14px; align-items: flex-start; }
    .thumb { width: 96px; height: 72px; object-fit: cover; border-radius: 8px; flex-shrink: 0; background: #f5f5f4; }
    .thumb-empty { display: grid; place-items: center; font-size: 11px; color: #78716c; }
    .body { min-width: 0; flex: 1; }
    .badges { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
    .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: #f5f5f4; color: #44403c; font-weight: 700; }
    .badge-live { background: #dcfce7; color: #166534; }
    .badge-ended { background: #fee2e2; color: #991b1b; }
    .badge-fav { background: #fef3c7; color: #92400e; }
    h2 { font-size: 14px; margin: 0 0 6px; line-height: 1.4; }
    .price { font-size: 14px; margin: 0 0 4px; }
    .meta, .memo, .url { font-size: 11px; color: #57534e; margin: 3px 0 0; word-break: break-all; }
    .memo { color: #1c1917; background: #fffbeb; padding: 4px 8px; border-radius: 6px; }
    .muted { color: #78716c; font-size: 12px; }
    @media print {
      body { background: #fff; padding: 0; }
      .no-print { display: none !important; }
      .card { border-color: #d6d3d1; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>おく 保存データまとめ（${records.length}件）</h1>
        <p class="sub">書き出し日時：${escapeHtml(exportedLabel)}（日本時間）</p>
      </div>
      <button type="button" class="print-btn no-print" onclick="window.print()">印刷 / PDFとして保存</button>
    </header>
    ${cards}
  </div>
</body>
</html>`;
}
