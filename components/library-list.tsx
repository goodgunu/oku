"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { classify, countByFilter, type Filter } from "@/lib/classify";
import { readCompare, writeCompare } from "@/lib/compare";
import { SOURCE_TABS, WATCH_STATUS_LABELS, matchesQuery, sourceCounts, type SourceFilter, type WatchFilter } from "@/lib/library-filter";
import type { BulkAction } from "@/lib/bulk";
import { hasTag, tagsInUse } from "@/lib/tags";
import { matchingRuleQueries, recordMatchesRule, type WatchRule } from "@/lib/watchlist-shared";
import { DEFAULT_SORT, SORT_PRESETS, presetIdOf, sortListings, type SortState } from "@/lib/library-sort";
import { LibraryPager } from "@/components/library-pager";
import { CheckMark, Collapse, FloatingField, NAV_FORWARD, SaveButton, SharedElement, Stagger, showToast, useCountUp, useExit, useFlipList, vtName } from "@/lib/motion";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, PAGE_SIZE_KEY, paginate, parsePage, parsePageSize, type PageSize } from "@/lib/library-page";
import { DENSITY_KEY, parseDensity, type ListDensity } from "@/lib/library-density";
import { buildListingsCsv, buildPrintableHtml } from "@/lib/export";
import { listingsToIcs } from "@/lib/end-calendar";
import { endedPriceHeading, ENDED_STATUS_LABEL, formatElapsedDays, formatEndedDate, formatRemainingTime } from "@/lib/format";
import { compareBidLimit } from "@/lib/bid-limit";
import { compareTargetPrice } from "@/lib/target-price";
import { CONDITION_RANK_LABELS, CONDITION_RANKS, effectiveConditionRank } from "@/lib/condition-rank";
import type { ConditionRank, WatchStatus } from "@/lib/types";
import { formatPriceSum, libraryTotals, sumPrices } from "@/lib/listing-totals";
import { BULK_SAVE_LIMIT, capBulkUrls, extractListingUrls, formatBulkSaveSummary } from "@/lib/bulk-urls";
import { explainSaveError } from "@/lib/save-error";
import { AddToHomeGuide } from "@/components/add-to-home-guide";
import { RecentViewsBar } from "@/components/recent-views-bar";
import { writeLibraryNavIds } from "@/lib/library-nav";
import { TagEditor } from "@/components/tag-editor";
import { formatSavingsSinceSave, priceChange, savingsSinceSave, sinceSave } from "@/lib/price-history";
import { formatMonthlySpendLine, monthlySpend } from "@/lib/purchase";
import { sourceLabel } from "@/lib/source-labels";
import type { ArchiveRecord } from "@/lib/types";

type ArchiveResponse = {
  status: "ok" | "ended" | "error";
  message?: string;
  record?: ArchiveRecord;
  alreadySaved?: boolean;
};

function sourceBadgeClass(source: ArchiveRecord["source"]): string {
  switch (source) {
    case "mercari":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "paypay":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "jmty":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    default:
      return "border-[#E5C200] bg-[#FFF8D6] text-ink";
  }
}

export function LibraryList({
  listings: initialListings,
  watchRules = [],
}: {
  listings: ArchiveRecord[];
  watchRules?: WatchRule[];
}) {
  const router = useRouter();
  const [listings, setListings] = useState<ArchiveRecord[]>(initialListings);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<Filter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [watchOnly, setWatchOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [conditionRankFilter, setConditionRankFilter] = useState<ConditionRank | null>(null);
  const [watchFilter, setWatchFilter] = useState<WatchFilter>("all");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // 「あと◯時間」を1分ごとに更新する（画面が見えているときだけ。秒ごとのタイマーは使わない）
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") setNow(Date.now());
    };
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // 「/」で検索、「?」で案内、「Escape」で案内を閉じる（入力中や修飾キーつきは無視）
  useEffect(() => {
    function inEditable(el: EventTarget | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    }
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        setShowShortcuts(false);
        if (inEditable(e.target)) (e.target as HTMLElement).blur();
        return;
      }
      if (inEditable(e.target)) return;
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        setShowShortcuts((open) => !open);
        return;
      }
      if (e.key !== "/" || e.shiftKey) return;
      e.preventDefault();
      setShowShortcuts(false);
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // ページ分け: 表示件数はこのブラウザに覚える。今のページは ?page= に残す
  const [pageSize, setPageSize] = useState<PageSize>(() => {
    if (typeof window === "undefined") return DEFAULT_PAGE_SIZE;
    try {
      return parsePageSize(localStorage.getItem(PAGE_SIZE_KEY));
    } catch {
      return DEFAULT_PAGE_SIZE;
    }
  });
  const [density, setDensity] = useState<ListDensity>(() => {
    if (typeof window === "undefined") return "comfortable";
    try {
      return parseDensity(localStorage.getItem(DENSITY_KEY));
    } catch {
      return "comfortable";
    }
  });
  const [page, setPage] = useState(() =>
    typeof window === "undefined" ? 1 : parsePage(new URLSearchParams(window.location.search).get("page")),
  );
  const listTopRef = useRef<HTMLDivElement>(null);
  // ♡を押した時だけポンと弾ませる（id と押した回数を key にして毎回動かす）
  const [favPop, setFavPop] = useState<{ id: string; n: number } | null>(null);
  const [highlightId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("highlight"),
  );
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // 折りたたみ式「＋ URLから直接追加」フォーム
  const [showAdd, setShowAdd] = useState<boolean>(() => initialListings.length === 0);
  const [addUrl, setAddUrl] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [addMessage, setAddMessage] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [addErrorNext, setAddErrorNext] = useState<string | null>(null);
  const [pendingSave, setPendingSave] = useState<ArchiveRecord | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setListings(initialListings);
    if (initialListings.length === 0) {
      setShowAdd(true);
    }
  }, [initialListings]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incoming = params.get("saveUrl")?.trim();
    if (incoming && /^https?:\/\//i.test(incoming)) {
      setShowAdd(true);
      setAddUrl(incoming);
      params.delete("saveUrl");
      const next = params.toString();
      window.history.replaceState({}, "", next ? `/?${next}` : "/");
    }
  }, []);

  useEffect(() => {
    const savedCompare = readCompare();
    setCompareIds(savedCompare);
    if (savedCompare.length > 0) {
      setCompareMode(true);
    }
    try {
      const pending = sessionStorage.getItem("oku-pending-url") || "";
      if (pending) {
        sessionStorage.removeItem("oku-pending-url");
        setAddUrl(pending);
        setShowAdd(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const counts = countByFilter(listings, now);
  const usedTags = tagsInUse(listings);
  // 選んでいたタグが消えたら絞り込みも外す
  const activeTag = tagFilter && usedTags.some((t) => t.tag.toLowerCase() === tagFilter.toLowerCase()) ? tagFilter : null;
  const favoriteCount = listings.filter((item) => item.favorite).length;
  const watchMatchCount =
    watchRules.length > 0 ? listings.filter((item) => watchRules.some((rule) => recordMatchesRule(rule, item))).length : 0;
  const activeWatchOnly = watchOnly && watchMatchCount > 0;
  const srcCounts = sourceCounts(
    activeWatchOnly ? listings.filter((item) => watchRules.some((rule) => recordMatchesRule(rule, item))) : listings,
    statusFilter,
    query,
    favoritesOnly,
    now,
    tagFilter,
  );

  const filtered = listings.filter((item) => {
    if (statusFilter !== "all" && classify(item, now) !== statusFilter) return false;
    if (sourceFilter !== "all" && (item.source || "yahoo-auction") !== sourceFilter) return false;
    if (favoritesOnly && !item.favorite) return false;
    if (activeWatchOnly && !watchRules.some((rule) => recordMatchesRule(rule, item))) return false;
    if (!matchesQuery(item, query)) return false;
    if (!hasTag(item, activeTag)) return false;
    if (conditionRankFilter && effectiveConditionRank(item) !== conditionRankFilter) return false;
    if (watchFilter !== "all" && (item.watchStatus || "watching") !== watchFilter) return false;
    return true;
  });

  const shown = sortListings(filtered, sort, now);
  const shownNavKey = shown.map((item) => item.id).join(",");
  useEffect(() => {
    writeLibraryNavIds(shownNavKey ? shownNavKey.split(",") : []);
  }, [shownNavKey]);
  const liveIds = useMemo(() => new Set(listings.map((item) => item.id)), [listings]);

  // 並べ替え・絞り込み・表示件数が変わったら1ページ目に戻す
  const pageResetKey = JSON.stringify([query, sourceFilter, statusFilter, favoritesOnly, activeWatchOnly, activeTag, conditionRankFilter, watchFilter, sort, pageSize]);
  const [lastResetKey, setLastResetKey] = useState(pageResetKey);
  if (pageResetKey !== lastResetKey) {
    setLastResetKey(pageResetKey);
    setPage(1);
  }
  const paged = useMemo(() => paginate(shown, page, pageSize), [shown, page, pageSize]);
  const pagedIds = useMemo(() => paged.items.map((x) => x.id), [paged.items]);
  useFlipList(listRef, pagedIds);

  // 今のページを URL の ?page= に残す（1ページ目は付けない）。一覧があるときだけ
  useEffect(() => {
    if (listings.length === 0) return;
    const url = new URL(window.location.href);
    const current = url.searchParams.get("page");
    const want = paged.page > 1 ? String(paged.page) : null;
    if (current === want) return;
    if (want) url.searchParams.set("page", want);
    else url.searchParams.delete("page");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [listings.length, paged.page]);

  function goToPage(next: number) {
    setPage(next);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function changePageSize(next: PageSize) {
    setPageSize(next);
    try {
      localStorage.setItem(PAGE_SIZE_KEY, String(next));
    } catch {
      // 保存できないブラウザでは、この画面の間だけ使う
    }
  }

  function changeDensity(next: ListDensity) {
    setDensity(next);
    try {
      localStorage.setItem(DENSITY_KEY, next);
    } catch {
      // 保存できないブラウザでは、この画面の間だけ使う
    }
  }

  // 「おく」ボタン（SaveButton）から呼ぶ。失敗は throw して、ボタンに「保存できませんでした」を出す。
  // まとめて保存も、1件ずつ今までどおり { url } で /api/archive に送る（入力の形は変えない）。
  async function addListing() {
    const raw = addUrl.trim();
    if (addBusy) return;
    if (!raw) {
      const explained = explainSaveError("出品ページのURLを入れてください。");
      setAddError(explained.title);
      setAddErrorNext(explained.next);
      throw new Error("empty");
    }
    const extracted = extractListingUrls(raw);
    const all = extracted.length > 0 ? extracted : [raw];
    const { urls, omitted } = capBulkUrls(all);

    setAddBusy(true);
    setAddMessage(null);
    setAddError(null);
    setAddErrorNext(null);
    setPendingSave(null);
    try {
      const results: { url: string; data: ArchiveResponse | null; status?: number; network?: boolean }[] = [];
      for (const url of urls) {
        try {
          const response = await fetch("/api/archive", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ url }),
            cache: "no-store",
          });
          const data = (await response.json().catch(() => null)) as ArchiveResponse | null;
          results.push({ url, data, status: response.status });
        } catch {
          results.push({ url, data: null, network: true });
        }
      }

      const savedRecords: ArchiveRecord[] = [];
      let saved = 0;
      let updated = 0;
      let failed = 0;
      const failedUrls: string[] = [];
      let firstError: { title: string; next: string } | null = null;

      for (const result of results) {
        const data = result.data;
        if (!data || data.status === "error") {
          failed += 1;
          failedUrls.push(result.url);
          if (!firstError) {
            const explained = result.network
              ? explainSaveError("通信に失敗しました。もう一度試してください。")
              : explainSaveError(data?.message || "保存できませんでした。", result.status);
            firstError = explained;
          }
          continue;
        }
        const existed = Boolean(data.alreadySaved) || listings.some((item) => item.id === data.record?.id);
        if (existed) updated += 1;
        else saved += 1;
        if (data.record) savedRecords.push(data.record);
      }

      if (savedRecords.length > 0) {
        setListings((prev) => {
          const seen = new Set<string>();
          const next: ArchiveRecord[] = [];
          for (const rec of savedRecords) {
            if (seen.has(rec.id)) continue;
            seen.add(rec.id);
            next.push(rec);
          }
          return [...next, ...prev.filter((item) => !seen.has(item.id))];
        });
        setJustAddedId(savedRecords[0].id);
      }

      const leftover = [...failedUrls, ...all.slice(urls.length)];
      setAddUrl(leftover.join("\n"));

      if (saved === 0 && updated === 0) {
        const explained = firstError ?? explainSaveError("保存できませんでした。");
        setAddError(explained.title);
        setAddErrorNext(
          omitted > 0
            ? `${explained.next} 一度に保存できるのは${BULK_SAVE_LIMIT}件までです。残りのURLは欄に残しています。`
            : explained.next,
        );
        throw new Error("archive-error");
      }

      if (all.length === 1 && failed === 0) {
        const rec = savedRecords[0];
        const note = results[0]?.data?.status === "ended" ? "（終了済みとして保存）" : "";
        setAddMessage(
          updated > 0
            ? `この出品はすでに保存してあります。内容を更新しました${note}。`
            : `保存しました${note}: ${rec?.title || rec?.id}`,
        );
        if (rec) setPendingSave(rec);
      } else {
        setAddMessage(formatBulkSaveSummary({ saved, updated, failed, omitted }));
        if (saved === 1 && updated === 0 && savedRecords[0]) setPendingSave(savedRecords[0]);
        if (failed > 0 && firstError) {
          setAddError(firstError.title);
          setAddErrorNext(firstError.next);
        }
      }
      router.refresh();
    } catch (e) {
      if (!(e instanceof Error && (e.message === "archive-error" || e.message === "empty"))) {
        const explained = explainSaveError("通信に失敗しました。もう一度試してください。");
        setAddError(explained.title);
        setAddErrorNext(explained.next);
      }
      throw e;
    } finally {
      setAddBusy(false);
    }
  }


  async function savePendingTags(next: string[]) {
    if (!pendingSave) return;
    const id = pendingSave.id;
    const before = pendingSave.tags;
    setPendingSave((cur) => (cur ? { ...cur, tags: next } : cur));
    setListings((prev) => prev.map((item) => (item.id === id ? { ...item, tags: next } : item)));
    try {
      const res = await fetch(`/api/library/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: next }),
      });
      if (!res.ok) throw new Error("tag-save");
      const data = (await res.json()) as { listing?: ArchiveRecord; record?: ArchiveRecord };
      const updated = data.record || data.listing;
      if (updated) {
        setPendingSave(updated);
        setListings((prev) => prev.map((item) => (item.id === id ? updated : item)));
      }
    } catch {
      setPendingSave((cur) => (cur ? { ...cur, tags: before } : cur));
      setListings((prev) => prev.map((item) => (item.id === id ? { ...item, tags: before } : item)));
      showToast("タグを保存できませんでした。もう一度お試しください");
    }
  }

  function openPendingDetail() {
    if (!pendingSave) return;
    const id = pendingSave.id;
    setPendingSave(null);
    router.push(`/listings/${id}`);
  }

  // 消すカードはふっと薄れて消え、残りのカードが transform で詰まる（useExit → useFlipList）
  const exit = useExit<string>({
    onDone: (id) => setListings((prev) => prev.filter((item) => item.id !== id)),
  });

  async function remove(id: string) {
    if (!confirm("このメモを消しますか？")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/library/${id}`, { method: "DELETE" });
      if (!res.ok) return;
      exit.remove(id);
      const nextCmp = compareIds.filter((c) => c !== id);
      setCompareIds(nextCmp);
      writeCompare(nextCmp);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function toggleFavorite(item: ArchiveRecord) {
    const nextFav = !item.favorite;
    setFavPop((prev) => ({ id: item.id, n: (prev?.n ?? 0) + 1 }));
    setListings((prev) => prev.map((r) => (r.id === item.id ? { ...r, favorite: nextFav || undefined } : r)));
    await fetch(`/api/library/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorite: nextFav }),
    }).catch(() => undefined);
  }

  const shownIdSet = new Set(shown.map((s) => s.id));
  // 絞り込みで見えなくなった出品は、まとめ操作の対象にしない
  const effectiveSelected = selectedIds.filter((id) => shownIdSet.has(id));

  // 選択モード中は、まとめ操作バーに重ならないよう「トップへ戻る」を隠す
  useEffect(() => {
    if (!selectMode) return;
    const root = document.documentElement;
    root.setAttribute("data-select-mode", "");
    return () => root.removeAttribute("data-select-mode");
  }, [selectMode]);

  function toggleSelected(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedIds([]);
  }

  async function runBulk(action: BulkAction) {
    const ids = effectiveSelected;
    if (ids.length === 0 || bulkBusy) return;
    if (action === "delete" && !confirm(`選んだ${ids.length}件を消しますか？元に戻せません。`)) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/library/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids }),
      });
      if (!res.ok) {
        showToast("まとめての操作ができませんでした");
        return;
      }
      const data = (await res.json()) as { done?: string[]; failed?: string[] };
      const done = Array.isArray(data.done) ? data.done : [];
      const failed = Array.isArray(data.failed) ? data.failed : [];
      if (action === "delete") {
        for (const id of done) exit.remove(id);
        const nextCmp = compareIds.filter((c) => !done.includes(c));
        setCompareIds(nextCmp);
        writeCompare(nextCmp);
      } else if (action === "pass" || action === "watch") {
        const watchStatus = action === "pass" ? "passed" : "watching";
        setListings((prev) => prev.map((r) => (done.includes(r.id) ? { ...r, watchStatus } : r)));
      } else {
        const fav = action === "favorite";
        setListings((prev) => prev.map((r) => (done.includes(r.id) ? { ...r, favorite: fav || undefined } : r)));
      }
      setSelectedIds(failed);
      const verb =
        action === "delete"
          ? "消しました"
          : action === "favorite"
            ? "お気に入りに入れました"
            : action === "unfavorite"
              ? "お気に入りから外しました"
              : action === "pass"
                ? "見送りにしました"
                : "検討中に戻しました";
      showToast(failed.length > 0 ? `${done.length}件を${verb}（${failed.length}件はできませんでした）` : `${done.length}件を${verb}`);
      if (action === "delete") router.refresh();
    } catch {
      showToast("通信に失敗しました");
    } finally {
      setBulkBusy(false);
    }
  }

  function toggleCompare(id: string) {
    setCompareNotice(null);
    if (compareIds.includes(id)) {
      const next = compareIds.filter((x) => x !== id);
      setCompareIds(next);
      writeCompare(next);
      return;
    }
    if (compareIds.length >= 4) {
      setCompareNotice("比べられるのは4件までです。");
      return;
    }
    const next = [...compareIds, id].slice(0, 4);
    setCompareIds(next);
    writeCompare(next);
  }

  const hasExtraFilter =
    statusFilter !== "all" || sourceFilter !== "all" || favoritesOnly || activeWatchOnly || Boolean(activeTag) || Boolean(conditionRankFilter) || watchFilter !== "all" || Boolean(query.trim());

  function clearFilters() {
    setStatusFilter("all");
    setSourceFilter("all");
    setFavoritesOnly(false);
    setWatchOnly(false);
    setTagFilter(null);
    setConditionRankFilter(null);
    setWatchFilter("all");
    setQuery("");
  }

  function exportCsv() {
    const target = shown.length > 0 ? shown : listings;
    if (target.length === 0) return;
    const csv = buildListingsCsv(target);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    a.href = url;
    a.download = `oku-listings-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function exportPrintable() {
    const target = shown.length > 0 ? shown : listings;
    if (target.length === 0) return;
    const html = buildPrintableHtml(target);
    const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) {
      const a = document.createElement("a");
      a.href = url;
      a.download = `oku-summary-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  function exportIcs() {
    const target = (shown.length > 0 ? shown : listings).filter((item) => item.availability !== "ended");
    const ics = listingsToIcs(target);
    if (!ics) {
      showToast("カレンダーに出せる終了時刻がありません");
      return;
    }
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `oku-end-times-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  const totals = libraryTotals(shown);
  const totalsParts: string[] = [];
  const liveLabel = formatPriceSum(totals.live);
  if (liveLabel) totalsParts.push(`出品中の合計 ${liveLabel}`);
  const favLabel = formatPriceSum(totals.favorites);
  if (favLabel && totals.favorites.counted > 0) totalsParts.push(`お気に入り ${favLabel}`);
  const totalsLine = totalsParts.join(" ／ ");
  const savings = savingsSinceSave(shown);
  const savingsLine = formatSavingsSinceSave(savings);
  const spendRows = monthlySpend(listings);
  const spendLine = formatMonthlySpendLine(spendRows);
  const selectedSum = formatPriceSum(sumPrices(listings.filter((item) => effectiveSelected.includes(item.id))));

  return (
    // 比較バーが出ている間は、バーの高さ分の余白を下に足して、フッターのリンクが隠れないようにする
    <div className={`space-y-4 ${compareIds.length > 0 || compareMode || selectMode ? "pb-[calc(5rem+env(safe-area-inset-bottom))]" : ""}`}>
      {/* 上部バー: タイトル・件数 ＋ アクションボタン（＋ URLから直接追加 / 使い方（LINE）） */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#ffdc00] pb-2.5">
        <div className="flex items-baseline gap-2">
          <h2 className="text-lg font-bold text-ink">ライブラリ</h2>
          <span className="text-xs font-medium tabular-nums text-muted"><CountNum value={listings.length} />件</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-expanded={showAdd}
            onClick={() => setShowAdd((v) => !v)}
            className={`motion-press inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors ${
              showAdd
                ? "border-ink bg-ink text-white"
                : "border-[#ffdc00] bg-[#ffdc00] text-black hover:bg-[#f5c400]"
            }`}
          >
            {showAdd ? "× 閉じる" : "URLから追加する"}
          </button>
          {listings.length > 0 && (
            <>
              <button
                type="button"
                onClick={exportCsv}
                title={hasExtraFilter ? `表示中の${shown.length}件をCSVで書き出す` : `全${listings.length}件をCSVで書き出す`}
                className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-ink hover:bg-[#FFF8D6]"
              >
                CSVを書き出す
              </button>
              <button
                type="button"
                onClick={exportPrintable}
                title={hasExtraFilter ? `表示中の${shown.length}件を印刷・PDF用に開く` : `全${listings.length}件を印刷・PDF用に開く`}
                className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-ink hover:bg-[#FFF8D6]"
              >
                印刷用に開く
              </button>
              <button
                type="button"
                onClick={exportIcs}
                title="表示中の、まだ終わっていない出品の終了時刻をカレンダーに追加します"
                className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-ink hover:bg-[#FFF8D6]"
              >
                終了時刻をカレンダーに追加する
              </button>
            </>
          )}
          <a
            href="#line-add-card"
            className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-ink hover:bg-[#FFF8D6]"
          >
            LINEの使い方を見る
          </a>
        </div>
      </div>
      <RecentViewsBar liveIds={liveIds} />

      {savingsLine ? (
        <p
          className={`text-xs font-bold tabular-nums ${
            savings.droppedCount > 0 && savings.roseCount === 0 ? "text-emerald-800" : "text-ink/80"
          }`}
        >
          {savingsLine}
        </p>
      ) : null}
      {totalsLine ? <p className="text-xs font-bold tabular-nums text-ink/80">{totalsLine}</p> : null}
      {spendLine ? <p className="text-xs font-bold tabular-nums text-ink/80">{spendLine}</p> : null}

      {showShortcuts ? (
        <div
          role="dialog"
          aria-label="キーボードの使い方"
          className="max-w-full min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-sm font-bold text-ink">キーボードの使い方</h3>
            <button type="button" onClick={() => setShowShortcuts(false)} className="text-xs font-bold text-muted hover:text-ink">
              閉じる
            </button>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm text-ink">
            <li><kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-bold">/</kbd> 一覧の検索欄に移る</li>
            <li><kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-bold">?</kbd> この案内を開く／閉じる</li>
            <li><kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-bold">Esc</kbd> 案内を閉じる。入力中ならそこから抜ける</li>
          </ul>
        </div>
      ) : null}

      {/* 折りたたみ URL 追加フォーム */}
      {/* 高さ＋フェードで開閉（中身は小さめのフォームだけ） */}
      <Collapse open={showAdd}>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="rounded-2xl border border-[#F3E5AB] bg-[#FFF8D6]/60 p-4 shadow-xs sm:p-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
            {/* フォーカスでラベルが上に浮く。エラーの時は小さく震える */}
            <FloatingField
              as="textarea"
              rows={3}
              id="yahoo-url"
              label="出品ページのURL"
              hint="複数のURLは、改行や空白で区切って貼れます。一度に5件まで。"
              error={addError || undefined}
              value={addUrl}
              onChange={(e) => {
                setAddUrl(e.target.value);
                if (addError) { setAddError(null); setAddErrorNext(null); }
              }}
              wrapperClassName="min-w-0 flex-1"
              className="rounded-lg border border-border bg-white text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#ffdc00]"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
            />
            {/* 押す→「おくっています」→チェック。Enter での送信もこのボタンの click になる */}
            <SaveButton
              type="submit"
              onClick={(e) => {
                e.preventDefault();
                return addListing();
              }}
              labels={{ saving: "おくっています", done: "おきました" }}
              className="h-14 shrink-0 rounded-lg bg-[#ffdc00] px-6 text-sm font-extrabold text-black shadow-xs hover:bg-[#f5c400]"
            >
              おく
            </SaveButton>
          </div>
          {addErrorNext && (
            <div className="mt-3 space-y-1 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs leading-5 text-ink" role="alert">
              <p className="font-bold text-red-700">{addError}</p>
              <p>次は：{addErrorNext}</p>
            </div>
          )}
          {addMessage && (
            <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-live">
              <CheckMark size={16} />
              {addMessage}
            </p>
          )}
          {pendingSave && (
            <div className="mt-3 space-y-3 rounded-xl border border-[#E5C200] bg-white p-3">
              <p className="text-xs font-bold text-ink">タグを付けますか？（任意）</p>
              <TagEditor tags={pendingSave.tags ?? []} onChange={(next) => void savePendingTags(next)} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={openPendingDetail}
                  className="inline-flex h-9 items-center rounded-full bg-[#ffdc00] px-3.5 text-xs font-bold text-black hover:bg-[#f5c400]"
                >
                  詳細を見る
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSave(null)}
                  className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-xs font-bold text-ink hover:bg-background"
                >
                  いまは閉じる
                </button>
              </div>
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted">
            出品が生きているうちにURLを貼ると、タイトル・価格・写真などをメモとして残します。各アプリの共有からLINEの「おく」へ送ることもできます。
          </p>
        </form>
      </Collapse>

      {addBusy && (
        <div
          aria-live="polite"
          className="motion-crossfade flex items-center gap-3 rounded-2xl border border-[#E5C200] bg-[#FFFDF2] p-3.5 shadow-xs"
        >
          <div className="motion-skeleton grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#FFF8D6] text-xs font-bold text-amber-900">
            取得中
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-bold text-ink">出品ページを読み取っています…</p>
            <div className="motion-skeleton h-3 w-3/4 rounded bg-black/10" />
            <div className="motion-skeleton h-3 w-1/2 rounded bg-black/10" />
          </div>
        </div>
      )}

      {listings.length === 0 ? (
        <div className="rounded-2xl border border-[#F3E5AB] bg-[#FFF8D6]/60 px-5 py-6 text-left" data-empty="none">
          <p className="text-sm font-extrabold text-ink">保存した出品はまだありません</p>
          <p className="mt-1 text-xs leading-6 text-muted">
            まずは気になる出品を1件残してみましょう。上の欄にURLを貼って「おく」を押すか、各アプリの共有メニューから公式LINE「おく」に送ると、ここにカードが並びます。
          </p>
          <ol className="mt-3 grid gap-2 text-xs leading-5 text-ink sm:grid-cols-2">
            <li className="rounded-xl border border-[#F3E5AB] bg-white p-3">
              <p className="font-bold">方法1：URLを貼って残す</p>
              <p className="mt-1 text-muted">ヤフオク・メルカリ・PayPayフリマ・ジモティーのURLを上の欄に貼るだけ。</p>
            </li>
            <li className="rounded-xl border border-[#CBEFD8] bg-white p-3">
              <p className="font-bold">方法2：LINEから共有して残す</p>
              <p className="mt-1 text-muted">
                公式LINE「おく」（@916kdopz）を友だち追加して、出品ページの共有ボタンから送ると自動で保存されます。
              </p>
              <a
                href="https://line.me/R/ti/p/@916kdopz"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex h-8 items-center rounded-full bg-[#06C755] px-3 text-xs font-bold text-white hover:opacity-95"
              >
                公式LINEを友だち追加
              </a>
            </li>
          </ol>
        </div>
      ) : (
        <>
          {/* サイト別タブ */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="サイトで絞る">
            {SOURCE_TABS.map((tab) => {
              const active = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  data-source-filter={tab.id}
                  onClick={() => setSourceFilter(tab.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-[#ffdc00] bg-[#ffdc00] text-black shadow-2xs"
                      : "border-border bg-card text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}（{srcCounts[tab.id] ?? 0}）
                </button>
              );
            })}
          </div>

          {/* ステータス＋お気に入り＋比較トグル＋検索＋並び替え */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3 sm:p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  className="relative inline-grid max-w-full min-w-0 grid-cols-3 overflow-hidden rounded-lg border border-border bg-card shadow-2xs"
                  role="group"
                  aria-label="出品の状態"
                >
                  {/* 選んだタブの黄色い下地が、横にすべって移る */}
                  <span
                    aria-hidden="true"
                    className="motion-tab-indicator pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-[#ffdc00]"
                    style={{ transform: `translateX(${(["all", "live", "ended"] as const).indexOf(statusFilter) * 100}%)` }}
                  />
                  {(
                    [
                      ["all", "すべて"],
                      ["live", "出品中"],
                      ["ended", "掲載終了"],
                    ] as const
                  ).map(([k, label], idx) => {
                    const active = statusFilter === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStatusFilter(k)}
                        className={`relative h-9 px-2.5 text-xs font-bold transition-colors ${idx ? "border-l border-border" : ""} ${
                          active ? "text-black" : "text-muted hover:text-ink"
                        }`}
                      >
                        {label} <span className="tabular-nums opacity-80"><CountNum value={counts[k]} /></span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setFavoritesOnly((v) => !v)}
                  aria-pressed={favoritesOnly}
                  data-control="favorites"
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-bold transition ${
                    favoritesOnly
                      ? "border-[#ffdc00] bg-[#fff8d6] text-ink"
                      : "border-border bg-card text-muted hover:text-ink"
                  }`}
                >
                  <span className={favoritesOnly ? "text-amber-500" : ""}>{favoritesOnly ? "♥" : "♡"}</span>
                  お気に入り（{favoriteCount}）
                </button>

                {watchMatchCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setWatchOnly((v) => !v)}
                    aria-pressed={activeWatchOnly}
                    data-control="watch-match"
                    className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-bold transition ${
                      activeWatchOnly
                        ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                        : "border-border bg-card text-muted hover:text-ink"
                    }`}
                  >
                    ウォッチ一致（{watchMatchCount}）
                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={selectMode}
                  data-control="select-mode"
                  onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-bold transition ${
                    selectMode ? "border-ink bg-ink text-white" : "border-border bg-card text-muted hover:text-ink"
                  }`}
                >
                  {selectMode ? "選択をやめる" : "選ぶ"}
                </button>

                <button
                  type="button"
                  aria-pressed={compareMode || compareIds.length > 0}
                  onClick={() => setCompareMode((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-bold transition ${
                    compareMode || compareIds.length > 0
                      ? "border-ink bg-ink text-white"
                      : "border-border bg-card text-muted hover:text-ink"
                  }`}
                >
                  2〜4件を選んで比較
                </button>
              </div>

              <div className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:flex-initial">
                <div className="relative min-w-0 w-full flex-1 sm:min-w-[160px] sm:w-52 sm:flex-initial">
                  <input
                    ref={searchRef}
                    id="library-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="タイトル・メモ・タグで検索"
                    aria-label="キーワードで検索"
                    className="h-9 w-full rounded-lg border border-border bg-background px-3 pr-8 text-xs text-ink outline-none focus:border-ink"
                  />
                  <kbd
                    className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-bold text-muted sm:inline"
                    title="キーボードの / で検索欄に移ります"
                  >
                    /
                  </kbd>
                </div>
                <button
                  type="button"
                  aria-pressed={showShortcuts}
                  title="キーボードの使い方"
                  onClick={() => setShowShortcuts((open) => !open)}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold ${
                    showShortcuts ? "border-ink bg-ink text-white" : "border-border bg-card text-muted hover:text-ink"
                  }`}
                >
                  ?
                </button>
                <select
                  aria-label="並べ替え"
                  data-control="sort"
                  value={presetIdOf(sort)}
                  onChange={(e) => {
                    const found = SORT_PRESETS.find((p) => p.id === e.target.value);
                    if (found) setSort(found.sort);
                  }}
                  className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-bold text-ink outline-none focus:border-ink"
                >
                  {SORT_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {usedTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="タグで絞る" data-control="tag-filter">
                <span className="text-[11px] font-bold text-muted">タグ</span>
                {usedTags.slice(0, 20).map(({ tag, count }) => {
                  const active = activeTag?.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTagFilter(active ? null : tag)}
                      className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors ${
                        active
                          ? "border-[#ffdc00] bg-[#ffdc00] text-black"
                          : "border-border bg-card text-muted hover:text-ink"
                      }`}
                    >
                      #{tag}
                      <span className="tabular-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {CONDITION_RANKS.some((rank) => listings.some((item) => effectiveConditionRank(item) === rank)) && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="状態ランクで絞る" data-control="condition-rank-filter">
                <span className="text-[11px] font-bold text-muted">状態</span>
                {CONDITION_RANKS.map((rank) => {
                  const count = listings.filter((item) => effectiveConditionRank(item) === rank).length;
                  if (count === 0) return null;
                  const active = conditionRankFilter === rank;
                  return (
                    <button
                      key={rank}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setConditionRankFilter(active ? null : rank)}
                      className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors ${
                        active
                          ? "border-[#ffdc00] bg-[#ffdc00] text-black"
                          : "border-border bg-card text-muted hover:text-ink"
                      }`}
                    >
                      {CONDITION_RANK_LABELS[rank]}
                      <span className="tabular-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {listings.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="検討の状態で絞る" data-control="watch-status-filter">
                <span className="text-[11px] font-bold text-muted">検討</span>
                {(["watching", "contacted", "passed", "bought"] as WatchStatus[]).map((st) => {
                  const count = listings.filter((item) => (item.watchStatus || "watching") === st).length;
                  if (count === 0) return null;
                  const active = watchFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setWatchFilter(active ? "all" : st)}
                      className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors ${
                        active
                          ? "border-[#ffdc00] bg-[#ffdc00] text-black"
                          : "border-border bg-card text-muted hover:text-ink"
                      }`}
                    >
                      {WATCH_STATUS_LABELS[st]}
                      <span className="tabular-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {(hasExtraFilter || compareNotice) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                {hasExtraFilter ? (
                  <p className="flex items-center gap-2">
                    <span>{shown.length}件を表示中</span>
                    <button
                      type="button"
                      className="font-bold text-ink underline"
                      onClick={clearFilters}
                    >
                      絞り込みを解除
                    </button>
                  </p>
                ) : (
                  <span />
                )}
                {compareNotice && <p className="font-bold text-ended">{compareNotice}</p>}
              </div>
            )}
          </div>

          {shown.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center" data-empty="filtered">
              <p className="text-sm font-extrabold text-ink">条件に合う出品がありません</p>
              <p className="mt-1 text-xs leading-6 text-muted">キーワードや絞り込みを変えるか、一度解除して一覧に戻ってみてください。</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#ffdc00] px-5 text-sm font-bold text-black hover:bg-[#f5c400]"
              >
                絞り込みを解除
              </button>
            </div>
          ) : (
            <div ref={listTopRef} className="min-w-0 scroll-mt-3" data-library="paged">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2" data-library="page-info">
              <p className="text-sm" aria-live="polite">
                <span className="font-bold tabular-nums">{paged.total}</span>件中{" "}
                <span className="font-bold tabular-nums">{paged.from}〜{paged.to}</span>件を表示
              </p>
              <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex overflow-hidden rounded-lg border border-border" role="group" aria-label="一覧の詰まり方">
                {([
                  ["comfortable", "ゆったり"],
                  ["compact", "コンパクト"],
                ] as const).map(([id, label]) => {
                  const active = density === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => changeDensity(id)}
                      className={`h-11 px-3 text-xs font-bold ${
                        active ? "bg-[#ffdc00] text-black" : "bg-card text-muted hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted text-xs font-bold">表示件数</span>
                <select
                  data-control="page-size"
                  value={pageSize}
                  onChange={(event) => changePageSize(parsePageSize(event.target.value))}
                  className="h-11 rounded-lg border border-border bg-card px-3 text-sm font-bold"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}件
                    </option>
                  ))}
                </select>
              </label>
              </div>
            </div>
            {/* ページを替えると key が変わり、カードが上から順にふわっと入れ替わる（最初の10件まで時間差） */}
            <Stagger as="ul" ref={listRef} key={`${paged.page}-${density}`} skip={3} className={`min-w-0 ${density === "compact" ? "space-y-1.5" : "space-y-3"}`}>
              {paged.items.map((item) => {
                const first = item.photos[0];
                const thumb = first?.key ? `/api/photo/${item.id}/0` : first?.url;
                const change = priceChange(item);
                const saved = sinceSave(item);
                const compared = compareIds.includes(item.id);
                const remaining = item.availability === "live" ? formatRemainingTime(item.endTime, now) : null;
                const elapsed = formatElapsedDays(item.postedAt, item.savedAt, now);
                const endedDate = item.availability === "ended" ? formatEndedDate(item) : null;
                const displayPrice = item.availability === "ended" ? item.finalPriceLabel || item.priceLabel : item.priceLabel;
                return (
                  <li
                    key={item.id}
                    data-flip-id={item.id}
                    {...exit.itemProps(item.id)}
                    className={`motion-card-lift flex min-w-0 rounded-2xl border bg-card shadow-sm ${
                      density === "compact" ? "gap-2 p-2 sm:p-2.5" : "gap-3 p-3 sm:p-4"
                    } ${
                      compared || (selectMode && selectedIds.includes(item.id))
                        ? "border-2 border-[#ffdc00] bg-[#FFFDF2]"
                        : "border-border hover:border-ink/20"
                    } ${item.watchStatus === "passed" ? "opacity-60" : ""} ${
                      highlightId === item.id || justAddedId === item.id ? "motion-highlight" : ""
                    } ${justAddedId === item.id ? "motion-crossfade" : ""
                    }`}
                  >
                    {selectMode && (
                      <label className="-ml-1 flex min-h-11 w-9 shrink-0 cursor-pointer items-center justify-center self-center">
                        <span className="sr-only">「{item.title}」を選ぶ</span>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelected(item.id)}
                          className="size-5 accent-black"
                          data-control="select-item"
                        />
                      </label>
                    )}
                    <Link href={`/listings/${item.id}`} transitionTypes={[NAV_FORWARD]} className="motion-photo-hover flex min-w-0 flex-1 gap-3">
                      {/* 詳細の1枚目の写真とつながって見える（View Transitions。非対応ならふつうに切り替わる） */}
                      <SharedElement name={vtName("photo", item.id)}>
                        <div className={`motion-photo-zoom relative shrink-0 overflow-hidden rounded-xl border border-border bg-background ${density === "compact" ? "h-14 w-14 sm:h-16 sm:w-16" : "h-20 w-20 sm:h-24 sm:w-24"}`}>
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full items-center justify-center bg-yahoo/40 text-xs font-bold text-ink/50">
                              おく
                            </div>
                          )}
                        </div>
                      </SharedElement>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <AvailabilityBadge value={item.availability} />
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sourceBadgeClass(item.source)}`}>
                            {sourceLabel(item.source)}
                          </span>
                          {item.watchStatus && item.watchStatus !== "watching" && (
                            <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-bold text-ink">
                              {WATCH_STATUS_LABELS[item.watchStatus]}
                            </span>
                          )}
                          {item.paidYen != null ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              支払 {item.paidYen.toLocaleString("ja-JP")}円
                            </span>
                          ) : null}
                          {effectiveConditionRank(item) ? (
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                              {CONDITION_RANK_LABELS[effectiveConditionRank(item)!]}
                            </span>
                          ) : null}
                          {watchRules.length > 0 && (() => {
                            const hits = matchingRuleQueries(watchRules, item);
                            return hits.length > 0 ? (
                              <span
                                className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800"
                                title={`ウォッチ条件：${hits.join("、")}`}
                              >
                                ウォッチ一致
                              </span>
                            ) : null;
                          })()}
                          {remaining && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                remaining.urgent
                                  ? "motion-pop-once bg-red-100 text-red-700"
                                  : "bg-stone-100 text-stone-700"
                              }`}
                            >
                              {remaining.label}
                            </span>
                          )}
                          {elapsed && (
                            <span
                              className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700"
                              title={elapsed.basis === "posted" ? "元ページの掲載開始日からの日数" : "おくに保存した日からの日数"}
                            >
                              {elapsed.label}
                            </span>
                          )}
                          {change && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                change.direction === "down"
                                  ? "motion-price-down bg-emerald-100 text-emerald-800"
                                  : "motion-price-up bg-amber-100 text-amber-900"
                              }`}
                            >
                              {change.direction === "down" ? "↓ " : "↑ "}
                              {change.sinceSaveLabel}
                            </span>
                          )}
                        </div>
                        <p className={`break-words text-sm font-bold leading-snug text-ink ${density === "compact" ? "line-clamp-1" : "line-clamp-2"}`}>{item.title}</p>
                        {displayPrice && displayPrice !== "—" ? (
                          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-base font-extrabold tabular-nums text-ink">
                            {item.availability === "ended" ? (
                              <span className="text-[11px] font-bold text-ended">{endedPriceHeading(item)}</span>
                            ) : null}
                            <span>{displayPrice}</span>
                            {item.bidLimitYen != null && item.availability !== "ended" ? (
                              <span
                                className={`text-[11px] font-bold ${
                                  compareBidLimit(item.priceYen, item.bidLimitYen)?.status === "over"
                                    ? "text-red-700"
                                    : "text-emerald-800"
                                }`}
                              >
                                {compareBidLimit(item.priceYen, item.bidLimitYen)?.label}
                              </span>
                            ) : null}
                            {item.targetPriceYen != null && item.availability !== "ended" ? (
                              <span
                                className={`text-[11px] font-bold ${
                                  compareTargetPrice(item.priceYen, item.targetPriceYen)?.status === "reached"
                                    ? "text-emerald-800"
                                    : "text-muted"
                                }`}
                              >
                                {compareTargetPrice(item.priceYen, item.targetPriceYen)?.label}
                              </span>
                            ) : null}
                            {item.availability === "ended" && endedDate ? (
                              <span className="text-xs font-bold text-muted">終了日 {endedDate}</span>
                            ) : null}
                            {item.bidCount != null ? (
                              <span className="text-xs font-medium text-muted">入札 {item.bidCount}件</span>
                            ) : null}
                            {saved ? (
                              <span
                                className={`text-[11px] font-bold ${
                                  saved.deltaYen < 0 ? "text-emerald-800" : saved.deltaYen > 0 ? "text-amber-900" : "text-muted"
                                }`}
                              >
                                保存時 {saved.firstLabel}
                                {saved.deltaYen !== 0
                                  ? `（${saved.deltaYen < 0 ? "−" : "+"}${Math.abs(saved.deltaYen).toLocaleString("ja-JP")}円）`
                                  : ""}
                              </span>
                            ) : null}
                          </p>
                        ) : item.availability === "ended" && endedDate ? (
                          <p className="mt-1.5 text-xs font-bold text-muted">終了日 {endedDate}</p>
                        ) : null}
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
                          {item.availability !== "ended" && item.endTimeLabel && (
                            <span>終了 {item.endTimeLabel}</span>
                          )}
                          {item.condition && <span>状態: {item.condition}</span>}
                          {density !== "compact" && item.shipping && <span>{item.shipping}</span>}
                        </div>
                        {(item.tags?.length ?? 0) > 0 && (
                          <p className="mt-1 flex flex-wrap gap-1" aria-label="タグ">
                            {item.tags!.slice(0, 4).map((tag) => (
                              <span key={tag} className="rounded-full bg-[#fff8d6] px-2 py-0.5 text-[11px] font-bold text-ink">
                                #{tag}
                              </span>
                            ))}
                            {item.tags!.length > 4 && (
                              <span className="text-[11px] text-muted">ほか{item.tags!.length - 4}</span>
                            )}
                          </p>
                        )}
                      </div>
                    </Link>

                    <div className="flex shrink-0 flex-col items-end justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void toggleFavorite(item)}
                          aria-pressed={Boolean(item.favorite)}
                          aria-label={item.favorite ? "お気に入りから外す" : "お気に入りに入れる"}
                          className={`rounded-full px-2 py-1 text-sm ${
                            item.favorite ? "text-amber-500" : "text-muted/50 hover:text-ink"
                          }`}
                        >
                          <span
                            key={favPop?.id === item.id ? favPop.n : 0}
                            className={`inline-block ${favPop?.id === item.id ? "motion-pop" : ""}`}
                          >
                            {item.favorite ? "♥" : "♡"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          disabled={busyId === item.id}
                          className="rounded-md px-2 py-1 text-xs text-muted hover:bg-background hover:text-ended"
                        >
                          消す
                        </button>
                      </div>

                      <label
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold select-none ${
                          compared
                            ? "border-[#ffdc00] bg-[#ffdc00] text-black"
                            : "border-border bg-background text-ink"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={compared}
                          onChange={() => toggleCompare(item.id)}
                          className="accent-black"
                        />
                        比べる
                      </label>
                    </div>
                  </li>
                );
              })}
            </Stagger>
            <LibraryPager page={paged.page} totalPages={paged.totalPages} onChange={goToPage} />
            </div>
          )}
        </>
      )}

      {/* ホーム画面に追加する案内（ログイン後・折りたたみ＆非表示可） */}
      <AddToHomeGuide appName="おく" variant="app" />

      {/* 下部固定のまとめ操作バー（選択モード中） */}
      {selectMode && (
        <div className="motion-crossfade fixed inset-x-0 bottom-3 z-30 mx-auto max-w-lg px-4" data-control="bulk-bar">
          <div className="rounded-2xl border border-black/20 bg-ink px-4 py-3 text-xs font-bold text-white shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span aria-live="polite">
                {effectiveSelected.length > 0 ? `${effectiveSelected.length}件を選択中${selectedSum ? ` ／ 合計 ${selectedSum}` : ""}` : "カードの左のチェックで選びます"}
              </span>
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  className="text-white/80 underline hover:text-white"
                  onClick={() =>
                    setSelectedIds((prev) => {
                      const pageIds = paged.items.map((p) => p.id);
                      const allOn = pageIds.every((id) => prev.includes(id));
                      return allOn ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])];
                    })
                  }
                >
                  このページ全部
                </button>
                <button type="button" className="text-white/80 underline hover:text-white" onClick={exitSelectMode}>
                  完了
                </button>
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={bulkBusy || effectiveSelected.length === 0}
                onClick={() => void runBulk("favorite")}
                className="min-h-10 rounded-full bg-[#ffdc00] px-3.5 text-xs font-extrabold text-black hover:bg-[#f5c400] disabled:opacity-40"
              >
                ♥ お気に入りに入れる
              </button>
              <button
                type="button"
                disabled={bulkBusy || effectiveSelected.length === 0}
                onClick={() => void runBulk("unfavorite")}
                className="min-h-10 rounded-full bg-white/15 px-3.5 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-40"
              >
                ♡ 外す
              </button>
              <button
                type="button"
                disabled={bulkBusy || effectiveSelected.length === 0}
                onClick={() => void runBulk("pass")}
                className="min-h-10 rounded-full bg-white/15 px-3.5 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-40"
              >
                見送りにする
              </button>
              <button
                type="button"
                disabled={bulkBusy || effectiveSelected.length === 0}
                onClick={() => void runBulk("watch")}
                className="min-h-10 rounded-full bg-white/15 px-3.5 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-40"
              >
                検討中に戻す
              </button>
              <button
                type="button"
                disabled={bulkBusy || effectiveSelected.length === 0}
                onClick={() => void runBulk("delete")}
                className="min-h-10 rounded-full bg-red-600 px-3.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
              >
                まとめて消す
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 下部固定の比較バー */}
      {(compareIds.length > 0 || compareMode) && !selectMode && (
        <div className="motion-crossfade fixed inset-x-0 bottom-3 z-30 mx-auto max-w-md px-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/20 bg-ink px-4 py-2.5 text-xs font-bold text-white shadow-lg sm:rounded-full">
            <span>
              {compareIds.length > 0
                ? `${compareIds.length}件を選択中（2〜4件）`
                : "カードの「比べる」にチェック（2〜4件）"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCompareIds([]);
                  writeCompare([]);
                  setCompareMode(false);
                  setCompareNotice(null);
                }}
                className="text-white/75 underline hover:text-white"
              >
                解除
              </button>
              {compareIds.length >= 2 ? (
                <Link
                  href="/compare"
                  className="rounded-full bg-[#ffdc00] px-3.5 py-1 text-xs font-extrabold text-black hover:bg-[#f5c400]"
                >
                  並べて見る
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-full bg-white/20 px-3.5 py-1 text-xs font-bold text-white/60">
                  並べて見る
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AvailabilityBadge({ value }: { value: ArchiveRecord["availability"] }) {
  if (value === "live") {
    return <span className="rounded bg-live px-1.5 py-0.5 text-[10px] font-bold text-white">出品中</span>;
  }
  if (value === "ended") {
    return <span className="rounded bg-ended px-1.5 py-0.5 text-[10px] font-bold text-white" title={ENDED_STATUS_LABEL}>{ENDED_STATUS_LABEL}</span>;
  }
  return <span className="rounded bg-border px-1.5 py-0.5 text-[10px] font-bold text-muted">不明</span>;
}

/** 件数を 0 からふわっと数え上げて出す（最初の表示と、増減した時。視差効果を減らす設定なら即表示） */
function CountNum({ value }: { value: number }) {
  const shown = useCountUp(value, { duration: 600, animateInitial: true });
  return <>{Math.round(shown)}</>;
}
