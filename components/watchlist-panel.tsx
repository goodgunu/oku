"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useExit, useFlipList } from "@/lib/motion";
import {
  buildWatchSearchLinks,
  countMatchingRecords,
  type WatchKind,
  type WatchRule,
  type WatchSource,
} from "@/lib/watchlist-shared";
import type { ArchiveRecord } from "@/lib/types";

type Props = {
  listings: Pick<ArchiveRecord, "title" | "seller" | "category" | "source">[];
  /** サーバーで読み込んだ条件（渡されたら最初の取得を省く） */
  initialRules?: WatchRule[];
};

const SOURCE_LABELS: Record<WatchSource, string> = {
  all: "すべてのサイト",
  "yahoo-auction": "ヤフオク",
  mercari: "メルカリ",
  paypay: "Yahoo!フリマ",
  jmty: "ジモティー",
};

export function WatchlistPanel({ listings, initialRules }: Props) {
  const router = useRouter();
  const [rules, setRules] = useState<WatchRule[]>(initialRules ?? []);
  const [loading, setLoading] = useState(!initialRules);
  const [kind, setKind] = useState<WatchKind>("keyword");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<WatchSource>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialRules) return;
    let cancelled = false;
    fetch("/api/watchlist", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { rules?: WatchRule[] } | null) => {
        if (!cancelled) {
          setRules(Array.isArray(data?.rules) ? data.rules : []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialRules]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError("キーワードまたは出品者名を入力してください。");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, query: trimmed, source }),
      });
      const data = (await res.json()) as { rules?: WatchRule[]; message?: string };
      if (!res.ok) {
        setError(data.message || "登録できませんでした。");
      } else {
        setRules(Array.isArray(data.rules) ? data.rules : rules);
        setQuery("");
        router.refresh(); // 一覧の「ウォッチ一致」にも反映する
      }
    } catch {
      setError("通信に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  // 消した行はふっと消えて、残りが transform で詰まる
  const listRef = useRef<HTMLUListElement>(null);
  useFlipList(listRef, rules.map((r) => r.id));
  const exit = useExit<string>({ onDone: (id) => setRules((prev) => prev.filter((r) => r.id !== id)) });

  async function onDelete(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/watchlist?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        exit.remove(id);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="キーワード・出品者の新着ウォッチ"
      className="rounded-2xl border border-border bg-card p-4 sm:px-5"
    >
      <details open={rules.length > 0}>
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[#FFF8D6] px-2.5 py-0.5 text-xs font-bold text-ink">
              新着ウォッチ
            </span>
            <h3 className="text-sm font-bold text-ink">キーワード・出品者を登録して新着をチェック</h3>
          </div>
          <span className="text-xs text-muted tabular-nums">
            {loading ? "読み込み中…" : `${rules.length}件登録中`}
          </span>
        </summary>

        <p className="mt-2 text-xs leading-5 text-muted">
          探している型番や気になる出品者IDを登録しておくと、「今日の新着を見る」で各サイトの新着順ページをワンタップで開けます。保存した出品が条件に合うと、一覧に「ウォッチ一致」と出ます。
        </p>

        <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <select
            aria-label="ウォッチ種別"
            value={kind}
            onChange={(e) => setKind(e.target.value as WatchKind)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-ink"
          >
            <option value="keyword">キーワード</option>
            <option value="seller">出品者</option>
          </select>
          <select
            aria-label="対象サイト"
            value={source}
            onChange={(e) => setSource(e.target.value as WatchSource)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-ink"
          >
            {Object.entries(SOURCE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={kind === "seller" ? "出品者ID・出品者名" : "例: RPF1 18インチ、ソニー α7"}
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-ink placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={busy}
            className="shrink-0 rounded-full bg-[#ffdc00] px-4 py-2 text-xs font-bold text-black hover:bg-[#f5c400] disabled:opacity-50"
          >
            追加する
          </button>
        </form>

        {error && <p className="mt-2 text-xs font-bold text-red-700">{error}</p>}

        {!loading && rules.length > 0 && (
          <ul ref={listRef} className="mt-3 space-y-2">
            {rules.map((rule) => {
              const links = buildWatchSearchLinks(rule);
              const matched = countMatchingRecords(rule, listings);
              return (
                <li
                  key={rule.id}
                  data-flip-id={rule.id}
                  {...exit.itemProps(rule.id)}
                  className="rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-bold text-stone-700">
                        {rule.kind === "seller" ? "出品者" : "キーワード"}
                      </span>
                      <span className="font-bold text-ink">{rule.query}</span>
                      <span className="text-muted">（{SOURCE_LABELS[rule.source]}）</span>
                      {matched > 0 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          保存済み {matched}件
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onDelete(rule.id)}
                      className="text-xs font-bold text-muted hover:text-red-700"
                    >
                      削除
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2" data-control="watch-links">
                    {links.map((lk) => (
                      <a
                        key={lk.source}
                        href={lk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1 rounded-full bg-[#ffdc00] px-3.5 py-1.5 text-xs font-bold text-black shadow-2xs hover:bg-[#f5c400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        今日の新着を見る
                        <span className="font-medium opacity-70">（{SOURCE_LABELS[lk.source]}）</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </details>
    </section>
  );
}
