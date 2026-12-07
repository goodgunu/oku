"use client";

import { useMemo, useState } from "react";
import { formatYen } from "@/lib/format";
import { searchSoldHistory } from "@/lib/sold-history";
import type { ArchiveRecord } from "@/lib/types";

/** 自分の終了済み出品をキーワードで探し、落札価格の平均と幅を出す */
export function SoldHistoryPanel({ listings }: { listings: ArchiveRecord[] }) {
  const [query, setQuery] = useState("");
  const stats = useMemo(() => searchSoldHistory(listings, query), [listings, query]);
  const searched = query.normalize("NFKC").trim().length > 0;

  return (
    <section
      aria-label="落札価格の履歴検索"
      className="rounded-2xl border border-border bg-card p-4 sm:px-5"
      data-control="sold-history"
    >
      <h3 className="text-sm font-bold text-ink">落札価格の履歴検索</h3>
      <p className="mt-1 text-xs leading-5 text-muted">
        自分が保存して終了した出品から、キーワードに合うものの価格の目安を出します。ほかの人の落札データは使いません。
      </p>
      <label className="sr-only" htmlFor="sold-history-query">
        落札履歴のキーワード
      </label>
      <input
        id="sold-history-query"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="例：ニコン Z6、R35 リップ"
        className="mt-3 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-ink outline-none focus:border-ink"
      />
      {searched && !stats && (
        <p className="mt-3 text-xs font-bold text-muted">条件に合う終了済みの出品がありません。</p>
      )}
      {stats && (
        <div className="mt-3 rounded-xl border border-border bg-background px-3.5 py-3">
          <p className="flex flex-wrap items-baseline gap-x-2 leading-none">
            <span className="text-xs font-bold text-muted">中央値</span>
            <span className="text-2xl font-extrabold tabular-nums text-ink">{formatYen(stats.medianYen)}</span>
            <span className="text-xs text-muted">平均 {formatYen(stats.averageYen)}</span>
          </p>
          <p className="mt-1.5 text-xs text-muted">
            <span className="tabular-nums">
              {formatYen(stats.minYen)}〜{formatYen(stats.maxYen)}
            </span>
            ・終了済み {stats.count}件から（自分の保存履歴）
          </p>
        </div>
      )}
    </section>
  );
}
