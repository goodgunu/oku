"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { NAV_BACK, NAV_FORWARD } from "@/lib/motion";
import { neighbors, readLibraryNavIds, resolveNavIds } from "@/lib/library-nav";

export type NavItem = { id: string; title: string };

/** 詳細の「前の出品／次の出品」。一覧の今の並びがあればそれを使い、なければ保存順 */
export function ListingNeighbors({ currentId, savedItems }: { currentId: string; savedItems: NavItem[] }) {
  const savedIds = useMemo(() => savedItems.map((item) => item.id), [savedItems]);
  const savedKey = savedIds.join(",");
  const [ids, setIds] = useState(savedIds);

  useEffect(() => {
    setIds(resolveNavIds(currentId, readLibraryNavIds(), savedIds));
  }, [currentId, savedKey, savedIds]);

  const nav = neighbors(ids, currentId);
  if (!nav || nav.total <= 1) return null;

  const titleOf = (id: string | null) => (id ? savedItems.find((item) => item.id === id)?.title : undefined);
  const linkClass =
    "inline-flex min-h-8 min-w-0 max-w-full items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-bold text-ink hover:bg-background disabled:opacity-40";

  return (
    <nav className="flex min-w-0 flex-wrap items-center justify-between gap-2" aria-label="前後の出品" data-control="listing-neighbors">
      {nav.prevId ? (
        <Link href={`/listings/${nav.prevId}`} transitionTypes={[NAV_BACK]} className={linkClass} title={titleOf(nav.prevId)}>
          前の出品
        </Link>
      ) : (
        <span className={`${linkClass} pointer-events-none opacity-40`}>前の出品</span>
      )}
      <span className="text-[11px] font-bold tabular-nums text-muted">
        {nav.index} / {nav.total}
      </span>
      {nav.nextId ? (
        <Link href={`/listings/${nav.nextId}`} transitionTypes={[NAV_FORWARD]} className={linkClass} title={titleOf(nav.nextId)}>
          次の出品
        </Link>
      ) : (
        <span className={`${linkClass} pointer-events-none opacity-40`}>次の出品</span>
      )}
    </nav>
  );
}
