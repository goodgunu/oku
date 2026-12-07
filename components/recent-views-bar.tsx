"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NAV_FORWARD } from "@/lib/motion";
import { clearRecentViews, readRecentViews, type RecentView } from "@/lib/recent-views";

/** 一覧の上に出す「最近見た出品」。消された出品は出さない */
export function RecentViewsBar({ liveIds }: { liveIds: ReadonlySet<string> }) {
  const [items, setItems] = useState<RecentView[]>([]);

  useEffect(() => {
    setItems(readRecentViews().filter((item) => liveIds.has(item.id)));
  }, [liveIds]);

  if (items.length === 0) return null;

  return (
    <div className="min-w-0 space-y-1.5" data-control="recent-views">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold text-muted">最近見た出品</p>
        <button
          type="button"
          className="text-[11px] font-bold text-muted underline hover:text-ink"
          onClick={() => {
            clearRecentViews();
            setItems([]);
          }}
        >
          履歴を消す
        </button>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item.id} className="min-w-0 max-w-full">
            <Link
              href={`/listings/${item.id}`}
              transitionTypes={[NAV_FORWARD]}
              className="inline-flex max-w-full min-h-8 items-center rounded-full border border-border bg-card px-2.5 py-1 text-xs font-bold text-ink hover:bg-background"
              title={item.title}
            >
              <span className="min-w-0 truncate">{item.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
