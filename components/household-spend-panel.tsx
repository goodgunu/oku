"use client";

import { formatYen } from "@/lib/format";
import { monthlySpend } from "@/lib/purchase";
import type { ArchiveRecord } from "@/lib/types";

export function HouseholdSpendPanel({ listings }: { listings: ArchiveRecord[] }) {
  const rows = monthlySpend(listings);
  if (rows.length === 0) return null;

  return (
    <section
      aria-label="家計メモ"
      data-control="household-spend"
      className="rounded-2xl border border-border bg-card p-4 sm:px-5"
    >
      <h3 className="text-sm font-bold text-ink">家計メモ</h3>
      <p className="mt-1 text-xs leading-5 text-muted">
        詳細で「買った」と書いた支払額を、買った月ごとに合計しています。
      </p>
      <ul className="mt-3 divide-y divide-border">
        {rows.map((row) => (
          <li key={row.yearMonth} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5 text-sm">
            <span className="font-bold text-ink">{row.label}</span>
            <span className="tabular-nums font-extrabold text-ink">
              {formatYen(row.sumYen)}
              <span className="ml-2 text-xs font-bold text-muted">{row.count}件</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
