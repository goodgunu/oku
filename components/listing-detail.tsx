"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Copy, ExternalLink, RefreshCw, Search, Share } from "lucide-react";
import { DescriptionSection, EquipmentTags } from "@/components/detail-blocks";
import { PhotoGallery } from "@/components/photo-gallery";
import { PhotoPicker } from "@/components/photo-picker";
import { ShareXSheet, XIcon } from "@/components/share-x-sheet";
import { SpecChip } from "@/components/spec-chip";
import { TagEditor } from "@/components/tag-editor";
import { BidLimitField } from "@/components/bid-limit-field";
import { ListingNeighbors, type NavItem } from "@/components/listing-neighbors";
import { rememberRecentView } from "@/lib/recent-views";
import { TargetPriceField } from "@/components/target-price-field";
import { ConditionRankField } from "@/components/condition-rank-field";
import { PurchaseMemoField } from "@/components/purchase-memo-field";
import { NotifyThresholdCard } from "@/components/notify-threshold-card";
import { formatYen } from "@/lib/format";
import { AnimatedPrice, CheckMark, NAV_BACK, showToast, useInView, usePop, vtName } from "@/lib/motion";
import { WATCH_STATUS_LABELS } from "@/lib/library-filter";
import { buildPriceTimeline, endedPriceHeading, ENDED_STATUS_LABEL, formatElapsedDays, formatEndedDate, formatRelativeTime } from "@/lib/format";
import { priceChange, sinceSave } from "@/lib/price-history";
import { classify } from "@/lib/classify";
import { similarSearchUrl, type AlternativeCandidate, type MarketEstimate } from "@/lib/similar";
import { buildIcsCalendar, listingEndEvent } from "@/lib/end-calendar";
import { sourceLabel } from "@/lib/source-labels";
import { MERCARI_NOTE } from "@/lib/sources/mercari";
import type { ArchiveRecord, ConditionRank, WatchStatus } from "@/lib/types";

const WATCH_OPTIONS: WatchStatus[] = ["watching", "contacted", "passed", "bought"];

function downloadIcs(filename: string, ics: string) {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}


export function ListingDetail({
  initialListing,
  market = null,
  alternatives = [],
  navItems = [],
}: {
  initialListing: ArchiveRecord;
  market?: MarketEstimate | null;
  alternatives?: AlternativeCandidate[];
  navItems?: NavItem[];
}) {
  const router = useRouter();
  const [listing, setListing] = useState<ArchiveRecord>(initialListing);
  const [memo, setMemo] = useState(initialListing.memo || "");
  const [newEntry, setNewEntry] = useState("");
  const [savingMemo, setSavingMemo] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState("");
  const [pickingPhotos, setPickingPhotos] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMode, setShareMode] = useState<"x" | "native">("x");
  const [statusFlash, setStatusFlash] = useState(0);
  const [memoFlash, setMemoFlash] = useState(0);
  const [favPopRef, popFav] = usePop<HTMLButtonElement>();
  const [seenId, setSeenId] = useState(initialListing.id);
  if (initialListing.id !== seenId) {
    setSeenId(initialListing.id);
    setListing(initialListing);
    setMemo(initialListing.memo || "");
    setNewEntry("");
    setSavedNotice("");
    setChecking(false);
    setCheckNote("");
    setPickingPhotos(false);
    setShareOpen(false);
  }

  useEffect(() => {
    rememberRecentView({ id: listing.id, title: listing.title });
  }, [listing.id, listing.title]);


  const badge =
    listing.availability === "live"
      ? { label: "出品中", className: "bg-live text-white" }
      : listing.availability === "ended"
        ? { label: ENDED_STATUS_LABEL, className: "bg-ended text-white" }
        : { label: "不明", className: "bg-border text-muted" };

  const change = priceChange(listing);
  const saved = sinceSave(listing);
  const [now] = useState(() => Date.now());
  const elapsed = formatElapsedDays(listing.postedAt, listing.savedAt, now);
  const endedDate = listing.availability === "ended" ? formatEndedDate(listing) : null;
  const similarUrl = classify(listing, now) === "ended" ? similarSearchUrl(listing) : null;
  const effectivePriceYen = listing.availability === "ended" ? listing.finalPriceYen ?? listing.priceYen : listing.priceYen;
  const effectivePriceLabel = listing.availability === "ended" ? listing.finalPriceLabel || listing.priceLabel : listing.priceLabel;
  const photos = listing.photos.map((photo, index) => ({
    url: photo.key ? `/api/photo/${listing.id}/${index}` : photo.url,
    src: photo.key ? `/api/photo/${listing.id}/${index}` : photo.url,
    caption: photo.caption || "",
    alt: photo.caption || listing.title,
  }));

  const chips = [
    { label: "状態", value: listing.condition || "" },
    { label: "送料", value: listing.shipping || "" },
    { label: "地域", value: listing.prefecture || "" },
    { label: "即決", value: listing.buyNowYen != null ? formatYen(listing.buyNowYen) : "" },
    { label: "入札", value: listing.bidCount != null ? `${listing.bidCount}件` : "" },
  ].filter((c) => c.value);

  const tags = [
    ...(listing.category
      ? listing.category
          .split(/[>＞/・,、]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : []),
    ...(listing.condition ? [listing.condition] : []),
    ...(listing.shipping ? [listing.shipping] : []),
    ...(listing.prefecture ? [listing.prefecture] : []),
  ];

  async function patch(fields: Omit<Partial<ArchiveRecord>, "bidLimitYen" | "notifyMinDropYen" | "targetPriceYen" | "conditionRank" | "paidYen" | "purchasedAt"> & { bidLimitYen?: number | null; notifyMinDropYen?: number | null; targetPriceYen?: number | null; conditionRank?: ConditionRank | null; paidYen?: number | null; purchasedAt?: string | null }, noticeText?: string): Promise<boolean> {
    setSavingMemo(true);
    setSavedNotice("");
    let ok = false;
    try {
      const res = await fetch(`/api/library/${listing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (res.ok) {
        ok = true;
        const data = (await res.json()) as { record?: ArchiveRecord; listing?: ArchiveRecord };
        const updated = data.record || data.listing;
        if (updated) setListing(updated);
        if (noticeText) {
          // メモはメモ欄の横に出す。それ以外（写真の更新など）は下からのトーストで知らせる
          if (noticeText.includes("メモ") || noticeText.includes("タグ")) {
            setSavedNotice(noticeText);
            setMemoFlash((n) => n + 1);
          } else {
            showToast(noticeText);
          }
        }
      }
    } finally {
      setSavingMemo(false);
    }
    return ok;
  }

  async function saveTags(next: string[]) {
    const before = listing.tags;
    setListing((cur) => ({ ...cur, tags: next }));
    let ok = false;
    try {
      ok = await patch({ tags: next }, "タグを保存しました");
    } catch {
      ok = false;
    }
    if (!ok) {
      // 保存できなかったときは、画面のタグを元に戻す
      setListing((cur) => ({ ...cur, tags: before }));
      showToast("タグを保存できませんでした。もう一度お試しください");
    }
  }

  async function keepSelectedPhotos(indexes: number[]) {
    const nextPhotos = indexes
      .map((i) => listing.photos[i])
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    await patch({ photos: nextPhotos }, "残す写真を更新しました");
    setPickingPhotos(false);
  }

  async function addMemoEntry(e: React.FormEvent) {
    e.preventDefault();
    const text = newEntry.trim();
    if (!text) return;
    const nextEntries = [{ at: new Date().toISOString(), text }, ...(listing.memoEntries ?? [])];
    setNewEntry("");
    await patch({ memoEntries: nextEntries, memo }, "メモを追加しました");
  }

  async function checkNow() {
    if (checking) return;
    setChecking(true);
    setCheckNote("");
    try {
      const res = await fetch(`/api/library/${listing.id}/check`, { method: "POST" });
      if (!res.ok) {
        setCheckNote("確認できませんでした。");
        return;
      }
      const data = (await res.json()) as { record?: ArchiveRecord; failed?: boolean };
      if (data.record) setListing(data.record);
      setCheckNote(
        data.failed
          ? "元ページを読み取れませんでした（終了またはアクセス制限の可能性があります）。"
          : data.record?.availability === "ended"
            ? "終了していることを確認しました。"
            : "最新の状態に更新しました。",
      );
    } finally {
      setChecking(false);
    }
  }

  async function copySourceUrl() {
    const url = listing.sourceUrl;
    if (!url) {
      showToast("コピーできるURLがありません");
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("URLをコピーしました");
    } catch {
      showToast("コピーできませんでした。元ページのリンクから開いてください");
    }
  }

  async function removeListing() {
    if (!confirm("この出品メモを消しますか？")) return;
    await fetch(`/api/library/${listing.id}`, { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  return (
    <article className="space-y-6 pb-20">
      {/* ナビゲーション＆操作バー */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Link
          href="/"
          transitionTypes={[NAV_BACK]}
          className="inline-flex h-8 w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-black/15 bg-white px-3.5 text-xs font-bold text-[#0f1419] shadow-2xs hover:bg-black/5"
          data-control="back"
        >
          <ArrowLeft className="size-3.5" />
          保存した一覧
        </Link>
        <ListingNeighbors currentId={listing.id} savedItems={navItems} />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            ref={favPopRef}
            type="button"
            onClick={() => {
              popFav();
              void patch({ favorite: !listing.favorite });
            }}
            aria-pressed={Boolean(listing.favorite)}
            className={`motion-press inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold ${
              listing.favorite
                ? "border-[#ffdc00] bg-[#fff8d6] text-ink"
                : "border-border bg-card text-muted hover:text-ink"
            }`}
          >
            <span>{listing.favorite ? "♥" : "♡"}</span>
            お気に入り
          </button>

          <button
            type="button"
            onClick={() => {
              setShareMode("x");
              setShareOpen(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0f1419] px-3 text-xs font-bold text-white"
          >
            <XIcon className="size-3.5" />
            Xで共有する
          </button>

          <button
            type="button"
            onClick={() => {
              setShareMode("native");
              setShareOpen(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#0f1419] bg-white px-3 text-xs font-bold text-[#0f1419] hover:bg-background"
          >
            <Share className="size-3.5" />
            共有する
          </button>

          <button
            type="button"
            onClick={() => void copySourceUrl()}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-bold text-ink hover:bg-background"
            data-control="copy-url"
          >
            <Copy className="size-3.5" aria-hidden="true" />
            URLをコピーする
          </button>

          <button
            type="button"
            onClick={() => void checkNow()}
            disabled={checking}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-bold text-ink hover:bg-background disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${checking ? "animate-spin" : ""}`} />
            {checking ? "確認中…" : "掲載を確認する"}
          </button>

          <button
            type="button"
            onClick={() => void removeListing()}
            className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-xs font-bold text-muted hover:text-ended"
          >
            消す
          </button>
        </div>
      </div>

      {checkNote && (
        <p className="rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-ink">{checkNote}</p>
      )}

      {/* 写真ギャラリー / 写真ピッカー（のこす同様、上部に配置） */}
      {pickingPhotos ? (
        <PhotoPicker
          title={listing.title}
          photos={listing.photos.map((p, i) => ({
            ...p,
            src: p.key ? `/api/photo/${listing.id}/${i}` : p.url,
          }))}
          replacing={listing.photos.length > 0}
          busy={savingMemo ? "保存中…" : ""}
          onKeep={(indexes) => void keepSelectedPhotos(indexes)}
          onCancel={() => setPickingPhotos(false)}
        />
      ) : photos.length > 0 ? (
        <section className="space-y-3">
          <PhotoGallery photos={photos} title={listing.title} transitionName={vtName("photo", listing.id)} />
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => setPickingPhotos(true)}
              className="h-11 w-full rounded-xl bg-[#ffdc00] text-sm font-bold text-black shadow-2xs transition hover:bg-[#f5c400]"
            >
              残す写真を選び直す（{photos.length}枚）
            </button>
          )}
        </section>
      ) : null}

      {/* 掲載状態バー */}
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm shadow-sm">
        <span className="flex items-center gap-2">
          <span
            className={`inline-block size-2 rounded-full ${
              listing.availability === "live" ? "bg-live" : "bg-[#b5b5b5]"
            }`}
          />
          <span
            className={
              listing.availability === "ended"
                ? "font-bold text-ink"
                : listing.availability === "live"
                  ? "font-bold text-live"
                  : "text-muted"
            }
          >
            {listing.availability === "ended"
              ? ENDED_STATUS_LABEL
              : listing.availability === "live"
                ? "出品中"
                : "まだ確認していません"}
          </span>
        </span>
        {change && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              change.direction === "down" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
            }`}
          >
            {change.sinceSaveDetail}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink">
        {listing.sourceUrl ? (
          <a
            href={listing.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2"
          >
            元のページを開く
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        ) : (
          <span className="font-bold text-muted">元のページのURLはありません</span>
        )}
        {formatRelativeTime(listing.savedAt, now) ? (
          <time dateTime={listing.savedAt} title={formatRelativeTime(listing.savedAt, now)!.exact}>
            保存 {formatRelativeTime(listing.savedAt, now)!.label}
          </time>
        ) : null}
        {formatRelativeTime(listing.lastCheckedAt, now) ? (
          <time dateTime={listing.lastCheckedAt} title={formatRelativeTime(listing.lastCheckedAt, now)!.exact}>
            最終確認 {formatRelativeTime(listing.lastCheckedAt, now)!.label}
          </time>
        ) : (
          <span className="text-muted">最終確認はまだありません</span>
        )}
        {listing.availability !== "ended" && listingEndEvent(listing) ? (
          <button
            type="button"
            onClick={() => {
              const ev = listingEndEvent(listing);
              if (!ev) return;
              downloadIcs(`oku-end-${listing.id}.ics`, buildIcsCalendar([ev], "おく 終了時刻"));
            }}
            className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2"
          >
            終了時刻をカレンダーに追加する
          </button>
        ) : null}
      </div>

      {/* タイトル・価格・スペックチップ */}
      <div className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.className}`}>{badge.label}</span>
          <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-bold text-ink/70">
            {sourceLabel(listing.source)}
          </span>
          {elapsed && (
            <span
              className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700"
              title={elapsed.basis === "posted" ? "元ページの掲載開始日からの日数" : "おくに保存した日からの日数"}
            >
              {elapsed.label}
            </span>
          )}
          <span className="text-muted">{listing.id}</span>
        </div>

        <h1 className="text-[19px] font-bold leading-snug break-words text-ink sm:text-2xl">{listing.title}</h1>

        {effectivePriceLabel && effectivePriceLabel !== "—" ? (
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 leading-none">
            <span className={`text-xs font-bold ${listing.availability === "ended" ? "text-ended" : "text-muted"}`}>
              {listing.availability === "ended" ? endedPriceHeading(listing) : listing.priceKind === "current_bid" ? "現在価格" : "価格"}
            </span>
            <span className="text-[26px] font-extrabold tabular-nums text-ink sm:text-3xl">
              {effectivePriceYen != null ? (
                <AnimatedPrice value={effectivePriceYen} format={(n) => formatYen(Math.round(n))} />
              ) : (
                effectivePriceLabel
              )}
            </span>
            {listing.availability === "ended" && endedDate ? (
              <span className="text-xs font-bold text-muted">終了日 {endedDate}</span>
            ) : null}
            {saved ? (
              <span
                className={`text-xs font-bold ${
                  saved.deltaYen < 0 ? "text-emerald-800" : saved.deltaYen > 0 ? "text-amber-900" : "text-muted"
                }`}
              >
                保存時 {saved.firstLabel}
                {saved.deltaYen !== 0
                  ? `（${saved.deltaYen < 0 ? "−" : "+"}${Math.abs(saved.deltaYen).toLocaleString("ja-JP")}円）`
                  : ""}
              </span>
            ) : null}
          </div>
        ) : null}

        <BidLimitField
          priceYen={effectivePriceYen}
          bidLimitYen={listing.bidLimitYen}
          disabled={savingMemo}
          onSave={(value) => patch({ bidLimitYen: value }, value == null ? "入札上限を消しました" : "入札上限を保存しました")}
        />

        <TargetPriceField
          priceYen={effectivePriceYen}
          targetPriceYen={listing.targetPriceYen}
          favorite={listing.favorite}
          disabled={savingMemo}
          onSave={(value) => patch({ targetPriceYen: value }, value == null ? "値下げ待ちの目標を消しました" : "値下げ待ちの目標を保存しました")}
        />

        <NotifyThresholdCard
          value={listing.notifyMinDropYen}
          favorite={listing.favorite}
          disabled={savingMemo}
          onSave={(value) => patch({ notifyMinDropYen: value }, "値下げ通知の条件を保存しました")}
        />

        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1" data-card="chips">
            {chips.map((chip) => (
              <SpecChip key={chip.label} label={chip.label} value={chip.value} />
            ))}
          </div>
        )}

        {listing.detailLevel === "partial" && listing.source === "mercari" ? (
          <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted">{MERCARI_NOTE}</p>
        ) : null}
      </div>

      {market && (
        <section
          aria-label="落札相場の目安"
          data-card="market"
          className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">落札相場の目安</h2>
            <span className="text-[11px] text-muted">自分の保存履歴から出した目安</span>
          </div>
          <p className="flex flex-wrap items-baseline gap-x-2 leading-none">
            <span className="text-xs font-bold text-muted">中央値</span>
            <span className="text-2xl font-extrabold tabular-nums text-ink">{formatYen(market.medianYen)}</span>
          </p>
          <p className="text-xs text-muted">
            <span className="tabular-nums">
              {formatYen(market.minYen)}〜{formatYen(market.maxYen)}
            </span>
            ・似た終了済みの出品 {market.count}件から
          </p>
        </section>
      )}

      {alternatives.length > 0 && (
        <section
          aria-label="代わりの候補"
          data-card="alternatives"
          className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">代わりの候補</h2>
            <span className="text-[11px] text-muted">自分の保存分の、出品中のもの</span>
          </div>
          <ul className="space-y-1.5">
            {alternatives.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/listings/${item.id}`}
                  className="flex items-baseline justify-between gap-3 rounded-lg px-1 py-1.5 text-sm text-ink hover:bg-background"
                >
                  <span className="min-w-0 line-clamp-2 font-bold">{item.title}</span>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums">
                    {item.priceLabel && item.priceLabel !== "—" ? item.priceLabel : "価格なし"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {similarUrl && (
        <a
          href={similarUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-control="similar-search"
          className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold text-ink shadow-sm hover:bg-background"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="size-4" aria-hidden="true" />
            {sourceLabel(listing.source)}で似た出品を探す
          </span>
          <ExternalLink className="size-3.5 text-muted" aria-hidden="true" />
        </a>
      )}

      {/* 検討ステータス（のこす同様のピル型セグメント） */}
      <div
        key={`watch-${statusFlash}`}
        className={`flex rounded-full border border-border bg-card p-1 shadow-2xs ${statusFlash > 0 ? "motion-flash" : ""}`}
      >
        {WATCH_OPTIONS.map((st) => {
          const active = (listing.watchStatus || "watching") === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFlash((n) => n + 1);
                void patch({ watchStatus: st });
              }}
              className={`flex-1 rounded-full px-2 py-2 text-xs transition ${
                active ? "bg-[#ffdc00] font-bold text-black shadow-2xs" : "text-muted hover:text-ink"
              }`}
            >
              {WATCH_STATUS_LABELS[st]}
            </button>
          );
        })}
      </div>

      <ConditionRankField
        condition={listing.condition}
        conditionRank={listing.conditionRank}
        disabled={savingMemo}
        onSave={(value) =>
          patch(
            { conditionRank: value },
            value == null ? "状態ランクを出品ページの記載に戻しました" : "状態ランクを保存しました",
          )
        }
      />

      <PurchaseMemoField
        priceYen={effectivePriceYen}
        finalPriceYen={listing.finalPriceYen}
        paidYen={listing.paidYen}
        purchasedAt={listing.purchasedAt}
        bought={listing.watchStatus === "bought"}
        disabled={savingMemo}
        onSave={(value) =>
          patch(
            {
              paidYen: value.paidYen,
              purchasedAt: value.purchasedAt,
              ...(value.markBought ? { watchStatus: "bought" } : {}),
            },
            value.paidYen == null ? "家計メモを消しました" : "家計メモを保存しました",
          )
        }
      />

      {/* 要点 */}
      <section>
        <h2 className="border-b-2 border-[#ffdc00] pb-1 text-sm font-bold text-ink">要点</h2>
        <dl className="mt-2 grid grid-cols-2 rounded-xl border border-border bg-card px-4 shadow-sm">
          {listing.bidCount != null && <Fact label="入札" value={`${listing.bidCount}件`} />}
          {listing.buyNowYen != null && <Fact label="即決" value={formatYen(listing.buyNowYen)} />}
          {listing.seller && <Fact label="出品者" value={listing.seller} />}
          {listing.prefecture && <Fact label="出品地域" value={listing.prefecture} />}
          {listing.shipping && <Fact label="送料・発送" value={listing.shipping} />}
          {listing.condition && <Fact label="状態" value={listing.condition} />}
          {listing.category && <Fact label="カテゴリ" value={listing.category} />}
          {listing.endTimeLabel && <Fact label="終了" value={listing.endTimeLabel} />}
          {listing.postedAt && (
            <Fact
              label="掲載"
              value={new Date(listing.postedAt).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}
            />
          )}
          <Fact
            label="元ページ"
            value={
              <a
                href={listing.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-ink underline decoration-[#ffdc00] decoration-2 underline-offset-2 hover:text-black"
              >
                {sourceLabel(listing.source)}で開く
                <ExternalLink className="size-3.5" />
              </a>
            }
          />
        </dl>
      </section>

      {/* タグ・特徴（もっと見る開閉） */}
      <EquipmentTags items={tags} />

      {/* 出品者の説明（もっと見る開閉） */}
      <DescriptionSection text={listing.description} />

      {/* 価格推移と終了状態のタイムライン */}
      {(() => {
        const timeline = buildPriceTimeline(listing);
        if (timeline.steps.length === 0) return null;
        return (
          <section
            aria-label="価格推移と終了状態のタイムライン"
            className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink">価格推移・タイムライン</h2>
              {timeline.summaryText && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                    timeline.diffYen != null && timeline.diffYen < 0
                      ? "bg-emerald-100 text-emerald-800"
                      : timeline.diffYen != null && timeline.diffYen > 0
                        ? "bg-amber-100 text-amber-900"
                        : "bg-stone-100 text-stone-700"
                  }`}
                >
                  {timeline.summaryText}
                </span>
              )}
            </div>
            {(listing.priceHistory?.length ?? 0) >= 2 && <PriceSparkline points={listing.priceHistory!} />}
            <ol className="relative space-y-2.5 border-l-2 border-border pl-4 text-xs">
              {timeline.steps.map((step, idx) => {
                const dotColor =
                  step.kind === "ended"
                    ? "bg-ended"
                    : step.kind === "drop"
                      ? "bg-emerald-500"
                      : step.kind === "up"
                        ? "bg-amber-500"
                        : step.kind === "saved"
                          ? "bg-[#ffdc00] ring-1 ring-ink/30"
                          : "bg-stone-400";
                return (
                  <li key={`${step.kind}-${step.at}-${idx}`} className="relative">
                    <span
                      className={`absolute -left-[21px] top-1 inline-block size-2.5 rounded-full ${dotColor}`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="tabular-nums text-muted">{step.dateLabel}</span>
                        <span className={`font-bold ${step.kind === "ended" ? "text-ended" : "text-ink"}`}>
                          {step.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {step.priceLabel && (
                          <span className="font-extrabold tabular-nums text-ink">{step.priceLabel}</span>
                        )}
                        {step.deltaLabel && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              step.kind === "drop" || step.deltaLabel.includes("ダウン")
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {step.deltaLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })()}

      {/* 自分のメモ */}
      <section
        key={`memo-${memoFlash}`}
        className={`space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm ${memoFlash > 0 ? "motion-flash-success" : ""}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">自分のメモ（共有ページには出ません）</h2>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
              <CheckMark size={14} />
              {savedNotice}
            </span>
          )}
        </div>
        <TagEditor
          tags={listing.tags ?? []}
          disabled={savingMemo}
          onChange={(next) => void saveTags(next)}
        />
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={3}
          placeholder="状態・相場・出品者への質問メモなど"
          className="w-full rounded-lg border border-border bg-background p-3 text-sm outline-none focus:border-ink"
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingMemo}
            onClick={() => void patch({ memo }, "メモを保存しました")}
            className="rounded-full bg-[#ffdc00] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#f5c400] disabled:opacity-50"
          >
            {savingMemo ? "保存中…" : "メモを保存"}
          </button>
        </div>

        <form onSubmit={addMemoEntry} className="flex gap-2 border-t border-border pt-3">
          <input
            value={newEntry}
            onChange={(e) => setNewEntry(e.target.value)}
            placeholder="ひとことメモを時刻つきで残す"
            className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-xs outline-none focus:border-ink"
          />
          <button
            type="submit"
            disabled={savingMemo || !newEntry.trim()}
            className="rounded-lg border border-border bg-background px-3 text-xs font-bold text-ink hover:bg-card disabled:opacity-50"
          >
            残す
          </button>
        </form>

        {(listing.memoEntries?.length ?? 0) > 0 && (
          <ul className="space-y-1.5 pt-1 text-xs">
            {listing.memoEntries!.map((entry, idx) => (
              <li key={`${entry.at}-${idx}`} className="rounded-lg bg-background px-3 py-2">
                <time
                  className="mr-2 text-[11px] tabular-nums text-muted"
                  dateTime={entry.at}
                  title={formatRelativeTime(entry.at, now)?.exact || entry.at}
                >
                  {formatRelativeTime(entry.at, now)?.label || entry.at}
                </time>
                <span className="text-ink">{entry.text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-muted">
        {formatRelativeTime(listing.savedAt, now) ? (
          <time dateTime={listing.savedAt} title={formatRelativeTime(listing.savedAt, now)!.exact}>
            保存 {formatRelativeTime(listing.savedAt, now)!.label}
          </time>
        ) : null}
        {formatRelativeTime(listing.lastCheckedAt, now) ? (
          <>
            {" · "}
            <time dateTime={listing.lastCheckedAt} title={formatRelativeTime(listing.lastCheckedAt, now)!.exact}>
              最終確認 {formatRelativeTime(listing.lastCheckedAt, now)!.label}
            </time>
          </>
        ) : (
          " · 最終確認はまだありません"
        )}
        {formatRelativeTime(listing.updatedAt, now) ? (
          <>
            {" · "}
            <time dateTime={listing.updatedAt} title={formatRelativeTime(listing.updatedAt, now)!.exact}>
              更新 {formatRelativeTime(listing.updatedAt, now)!.label}
            </time>
          </>
        ) : null}
      </p>

      <p className="text-xs leading-6 text-muted">
        <a
          href="https://fleet-maple-mto3zo3.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          data-cross-site="nokosu"
          className="underline underline-offset-4 hover:text-ink"
        >
          気になる車は、のこすで残せるよ
        </a>
      </p>

      {/* 下部固定アクションバー（のこす共通） */}
      {!pickingPhotos && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 p-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={() => void checkNow()}
              className="h-11 flex-1 rounded-full border border-border bg-background text-sm font-bold text-ink hover:bg-card disabled:opacity-50"
            >
              {checking ? "確認中…" : "掲載を確認する"}
            </button>
            <a
              href={listing.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 flex-[1.4] items-center justify-center rounded-full bg-[#ffdc00] text-sm font-bold text-black shadow-2xs hover:bg-[#f5c400]"
            >
              {sourceLabel(listing.source)}で開く
            </a>
          </div>
        </div>
      )}

      <ShareXSheet
        key={`${listing.id}-${listing.updatedAt}-${shareMode}`}
        record={listing}
        open={shareOpen}
        onOpenChange={setShareOpen}
        mode={shareMode}
      />
    </article>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-border py-2.5 pr-3 last:border-b-0">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-bold text-ink">{value}</dd>
    </div>
  );
}

function PriceSparkline({ points }: { points: { at: string; priceYen: number | null }[] }) {
  const [ref, inView] = useInView<SVGSVGElement>({ once: true, threshold: 0.25 });
  // 触っている点（null なら非表示）。指やマウスに一番近い点の日付と価格を出す
  const [active, setActive] = useState<number | null>(null);
  const numeric = points.filter((p): p is { at: string; priceYen: number } => typeof p.priceYen === "number");
  if (numeric.length < 2) return null;
  const w = 280;
  const h = 64;
  const padX = 10;
  const padY = 10;
  const values = numeric.map((p) => p.priceYen);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = numeric.map((p, i) => {
    const x = padX + (i / (numeric.length - 1)) * (w - padX * 2);
    const y = padY + (1 - (p.priceYen - min) / span) * (h - padY * 2);
    return { x, y };
  });
  const dAttr = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const isDown = values[values.length - 1] < values[0];
  const stroke = isDown ? "#046C30" : "#B45309";

  function pick(clientX: number, rect: DOMRect) {
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * w;
    let best = 0;
    for (let i = 1; i < coords.length; i++) {
      if (Math.abs(coords[i].x - x) < Math.abs(coords[best].x - x)) best = i;
    }
    setActive(best);
  }

  const tip = active != null ? numeric[active] : null;
  const tipLeft = active != null ? (coords[active].x / w) * 100 : 0;
  return (
    <div className="relative [container-type:inline-size]">
      <svg
        ref={ref}
        viewBox={`0 0 ${w} ${h}`}
        className="h-16 w-full touch-pan-y overflow-visible rounded-lg bg-[#FAF7F2]"
        role="img"
        aria-label="価格推移グラフ（点を触ると日付と価格が出ます）"
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
      >
        <path
          className="motion-draw-line"
          pathLength={1}
          data-drawn={inView ? "true" : undefined}
          d={dAttr}
          fill="none"
          stroke={stroke}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {active != null && (
          <line x1={coords[active].x} x2={coords[active].x} y1={2} y2={h - 2} stroke="#0f1419" strokeOpacity={0.15} strokeWidth={1} />
        )}
        {coords.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r={i === active ? 5 : 3} fill={stroke} stroke={i === active ? "#fff" : "none"} strokeWidth={2} />
        ))}
      </svg>
      <div
        aria-live="polite"
        className="motion-chart-tip pointer-events-none absolute -top-9 left-0 whitespace-nowrap rounded-md bg-[#0f1419] px-2 py-1 text-xs font-bold tabular-nums text-white shadow"
        style={{
          transform: `translateX(clamp(0px, calc(${tipLeft}cqw - 50%), calc(100cqw - 100%)))`,
          opacity: tip ? 1 : 0,
        }}
      >
        {tip ? `${formatChartDate(tip.at)}　${formatYen(tip.priceYen)}` : ""}
      </div>
    </div>
  );
}

function formatChartDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const jst = new Date(d.getTime() + 9 * 3600 * 1000);
  return `${jst.getUTCMonth() + 1}/${jst.getUTCDate()}`;
}
