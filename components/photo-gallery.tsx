"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SharedElement } from "@/lib/motion";

export type GalleryPhoto = {
  url?: string;
  src?: string;
  caption?: string;
  category?: string;
  alt?: string;
};

export function PhotoNote({ caption, category }: { caption?: string; category?: string }) {
  const note = (caption || "").trim();
  const label = (category || "").trim();
  if (!note && !label) return null;
  return (
    <div className="mt-2">
      {label && label !== note ? <p className="text-xs text-muted">{label}</p> : null}
      {note ? <p className="text-sm leading-7 text-ink">{note}</p> : null}
    </div>
  );
}

export function PhotoGallery({
  photos,
  title = "",
  transitionName,
}: {
  photos: GalleryPhoto[];
  title?: string;
  /** 一覧のサムネとつなぐ名前（View Transitions）。1枚目にだけ付ける */
  transitionName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const dragX = useRef(0);
  const horizontal = useRef<boolean | null>(null);
  // 指に合わせて写真の列が動く量（px）。null の時は指が離れている
  const [drag, setDrag] = useState<number | null>(null);

  const close = useCallback(() => setOpen(false), []);
  const go = useCallback(
    (dir: 1 | -1) => {
      setIndex((current) => {
        const next = current + dir;
        return next < 0 || next >= photos.length ? current : next;
      });
    },
    [photos.length],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close, go]);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
    dragX.current = 0;
    horizontal.current = null;
  }
  function onTouchMove(e: React.TouchEvent) {
    if (!touchStart.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    if (horizontal.current === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      horizontal.current = Math.abs(dx) > Math.abs(dy);
    }
    if (!horizontal.current) return;
    // 端の写真では引っぱっても少ししか動かない
    const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === photos.length - 1);
    dragX.current = dx;
    setDrag(atEdge ? dx * 0.3 : dx);
  }
  function onTouchEnd() {
    const dx = dragX.current;
    touchStart.current = null;
    horizontal.current = null;
    dragX.current = 0;
    setDrag(null);
    if (dx < -60) go(1);
    else if (dx > 60) go(-1);
  }

  if (!photos.length) {
    return (
      <div className="grid aspect-[4/3] place-items-center rounded-xl border border-border bg-background text-sm text-muted">
        写真は保存されていません
      </div>
    );
  }
  const current = photos[Math.min(index, photos.length - 1)];
  const currentCaption = current.caption || current.alt || "";

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.map((photo, i) => {
          const src = photo.url || photo.src || "";
          const alt = photo.caption || photo.category || photo.alt || title;
          const button = (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => {
                setIndex(i);
                setOpen(true);
              }}
              className="overflow-hidden rounded-lg border border-border bg-card shadow-sm transition hover:opacity-95"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={alt} loading={i === 0 ? undefined : "lazy"} className="aspect-[4/3] w-full object-cover" />
            </button>
          );
          return i === 0 && transitionName ? (
            <SharedElement key={`${src}-${i}`} name={transitionName}>
              {button}
            </SharedElement>
          ) : (
            button
          );
        })}
      </div>

      {open && (
        <div role="dialog" aria-modal="true" className="motion-crossfade fixed inset-0 z-50 flex flex-col bg-black/90" onClick={close}>
          <div className="flex items-center justify-between px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm font-medium tabular-nums">
              {index + 1} / {photos.length}
            </span>
            <button
              type="button"
              aria-label="閉じる"
              onClick={close}
              className="rounded-full bg-white/10 px-3 py-1.5 text-lg leading-none hover:bg-white/20"
            >
              ×
            </button>
          </div>
          <div
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            {photos.length > 1 && (
              <button
                type="button"
                aria-label="前の写真"
                onClick={() => go(-1)}
                disabled={index === 0}
                className="absolute left-2 z-10 hidden rounded-full bg-white/15 px-3 py-2 text-white hover:bg-white/25 disabled:opacity-30 sm:block"
              >
                ‹
              </button>
            )}
            {/* 写真を横一列に並べ、列ごと transform で動かす（指に追従→離すとスッと次へ） */}
            <div
              className="motion-slide-track flex h-full w-full"
              data-dragging={drag !== null ? "true" : undefined}
              style={{ transform: `translate3d(calc(${-index * 100}% + ${drag ?? 0}px), 0, 0)` }}
            >
              {photos.map((photo, i) => {
                const near = Math.abs(i - index) <= 1;
                const src = photo.url || photo.src || "";
                return (
                  <div key={`${src}-${i}`} className="flex h-full w-full shrink-0 items-center justify-center" aria-hidden={i !== index}>
                    {near ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={src}
                        alt={i === index ? currentCaption || title : ""}
                        className="max-h-[80vh] max-w-[100vw] object-contain select-none"
                        draggable={false}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
            {photos.length > 1 && (
              <button
                type="button"
                aria-label="次の写真"
                onClick={() => go(1)}
                disabled={index === photos.length - 1}
                className="absolute right-2 z-10 hidden rounded-full bg-white/15 px-3 py-2 text-white hover:bg-white/25 disabled:opacity-30 sm:block"
              >
                ›
              </button>
            )}
          </div>
          {(currentCaption || current.category) && (
            <p className="px-4 py-3 text-center text-sm text-white/90" onClick={(e) => e.stopPropagation()}>
              {[current.category, currentCaption].filter((v, i, a) => v && a.indexOf(v) === i).join(" ・ ")}
            </p>
          )}
        </div>
      )}
    </>
  );
}
