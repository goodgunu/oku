"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useInView, useReducedMotion } from "@/lib/motion";

const YELLOW = "#ffdc00";
const YELLOW_ACCENT = "#92400E";

export const SAMPLE_ACTIVE = {
  site: "ヤフオク",
  category: "ホイール",
  title: "ENKEI RPF1RS 18x9.5j+12 114.3-5H シルバー 4本通し ＊1本裏リムにクラックあり　エンケイ　18インチ　5穴",
  titleShort: "ENKEI RPF1RS 18x9.5J+12",
  // カードで2行に収まる長さ（元タイトルは長く、途中の「クラックあり」で切れてしまうため）
  titleCard: "ENKEI RPF1RS 18x9.5J+12 114.3-5H シルバー 4本通し",
  priceLabel: "現在価格",
  price: "81,000円",
  priceNumber: "81,000",
  previousPrice: "86,000円",
  dropLabel: "5,000円値下げ",
  buyNow: "115,000円",
  bids: "2件",
  condition: "やや傷や汚れあり",
  shipping: "落札者負担",
  prefecture: "茨城県",
  endTime: "11月14日 21:48",
  photoCount: 10,
  photo: "/samples/enkei-rpf1.jpg",
  memo: "1本裏リムにクラック。補修前提で相場比較用に残す",
};

export const SAMPLE_MERCARI = {
  site: "メルカリ",
  category: "スニーカー",
  title: "モラルコード【MORAL CODE】 レザースニーカー 27cm ベージュ",
  titleShort: "モラルコード レザースニーカー 27cm",
  titleCard: "モラルコード レザースニーカー 27cm ベージュ",
  titleMini: "モラルコード スニーカー",
  priceLabel: "価格",
  price: "6,700円",
  priceNumber: "6,700",
  condition: "目立った傷や汚れなし",
  shipping: "送料込み",
  prefecture: "東京都",
  photoCount: 14,
  photo: "/samples/moral-code.jpg",
  url: "https://jp.mercari.com/item/m58867859200",
};

type Sample = {
  site: string;
  category: string;
  title: string;
  titleShort: string;
  titleCard: string;
  /** 狭いカード（使い方の4コマ目など）用。無ければ titleShort */
  titleMini?: string;
  priceLabel: string;
  price: string;
  priceNumber: string;
  photo: string;
  photoCount: number;
};

const PHOTO_BG = "#C5C3BE";

export function SamplePhoto({
  src = SAMPLE_ACTIVE.photo,
  alt = "保存した出品の見本写真",
  className = "",
  priority = false,
}: {
  src?: string;
  alt?: string;
  className?: string;
  /** ファーストビューの見本など、最初の描画から読み込みを始めたい時 */
  priority?: boolean;
}) {
  // ぼかし用に同じ写真をもう一枚大きく載せるのはやめる（LCP が遅れる原因になる）。
  // 背景色は呼び出し側のコンテナ（PHOTO_BG）に任せる。
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(max-width: 640px) 100vw, 420px"
      priority={priority}
      className={`object-contain ${className}`}
    />
  );
}

function Price({ sample, size = 20 }: { sample: Sample; size?: number }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 leading-none">
      <span className="text-[10px] font-bold whitespace-nowrap" style={{ color: "#666666" }}>{sample.priceLabel}</span>
      <span className="whitespace-nowrap">
        <span className="font-extrabold tabular-nums text-ink" style={{ fontSize: size }}>{sample.priceNumber}</span>
        <span className="ml-0.5 text-[11px] font-bold text-ink">円</span>
      </span>
    </p>
  );
}

function Badge({ sample }: { sample: Sample }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-[#E5C200] bg-[#FFF8D6] px-1.5 py-0.5 text-[9px] leading-none font-bold text-ink">
      {sample.site}
    </span>
  );
}

function SpecChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-[#FAF7F2] px-2 py-0.5 text-[11px] leading-4">
      <span className="shrink-0 font-medium text-muted">{label}</span>
      <span className="truncate font-bold text-ink">{value}</span>
    </span>
  );
}

export function MiniCard({ ended, sample = SAMPLE_ACTIVE }: { ended: boolean; sample?: Sample }) {
  return (
    <div className="flex min-w-0 overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className={`relative w-[38%] shrink-0 self-stretch overflow-hidden ${ended ? "grayscale opacity-80" : ""}`} style={{ background: PHOTO_BG }}>
        <SamplePhoto src={sample.photo} />
      </div>
      <div className="min-w-0 flex-1 border-l-2 p-2.5" style={{ borderColor: YELLOW }}>
        <p className="text-[10px] font-medium" style={{ color: "#666666" }}>{sample.category}</p>
        <p className="line-clamp-2 break-words text-[13px] leading-snug font-bold text-ink">{sample.titleMini ?? sample.titleShort}</p>
        <div className="mt-1"><Price sample={sample} size={19} /></div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-[11px]">
          <Badge sample={sample} />
          <span className={ended ? "font-bold text-ended" : "font-bold text-live"}>{ended ? "終了" : "出品中"}</span>
          <span className="text-muted"> ・ 検討中</span>
        </p>
      </div>
    </div>
  );
}

// 1枚のカードが「出品中 → 終了」に切り替わっても、写真とメモがそのまま残る様子をクロスフェードで見せる
export function MockList() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.35 });
  const [ended, setEnded] = useState(false);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (manual) return;
    if (reduced) {
      setEnded(true);
      return;
    }
    if (!inView) return;
    const t = window.setTimeout(() => setEnded(true), 850);
    return () => window.clearTimeout(t);
  }, [inView, reduced, manual]);

  return (
    <div ref={ref} className="mt-4 min-w-0 w-full">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div
          className="inline-flex rounded-full border border-border bg-white p-0.5 text-[11px] font-bold"
          role="group"
          aria-label="表示の切り替え"
        >
          <button
            type="button"
            aria-pressed={!ended}
            onClick={() => {
              setManual(true);
              setEnded(false);
            }}
            className={`rounded-full px-3 py-1 transition-colors ${
              !ended ? "bg-[#ffdc00] text-black" : "text-muted hover:text-ink"
            }`}
          >
            出品中
          </button>
          <button
            type="button"
            aria-pressed={ended}
            onClick={() => {
              setManual(true);
              setEnded(true);
            }}
            className={`rounded-full px-3 py-1 transition-colors ${
              ended ? "bg-ink text-white" : "text-muted hover:text-ink"
            }`}
          >
            終了後
          </button>
        </div>
        <span className="text-[11px] font-bold text-muted">
          {ended ? "出品が終わっても残る" : "保存したときの表示"}
        </span>
      </div>

      <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="flex min-w-0">
          <div
            className={`relative w-[38%] shrink-0 self-stretch overflow-hidden transition-opacity duration-300 ${
              ended ? "opacity-85" : "opacity-100"
            }`}
            style={{ background: PHOTO_BG }}
          >
            <SamplePhoto src={SAMPLE_ACTIVE.photo} />
            <span
              className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-bold text-white transition-opacity duration-300 ${
                ended ? "bg-ended" : "bg-live"
              }`}
            >
              {ended ? "終了" : "出品中"}
            </span>
          </div>
          <div className="min-w-0 flex-1 border-l-2 p-3" style={{ borderColor: YELLOW }}>
            <p className="text-[10px] font-medium" style={{ color: "#666666" }}>{SAMPLE_ACTIVE.category}</p>
            <p className="line-clamp-2 break-words text-[13px] leading-snug font-bold text-ink">
              {SAMPLE_ACTIVE.titleShort}
            </p>
            <div key={ended ? "ended" : "live"} className="motion-crossfade mt-1.5 flex flex-wrap items-baseline gap-x-1.5 leading-none">
              <span className="text-[10px] font-bold text-muted">
                {ended ? "落札価格" : SAMPLE_ACTIVE.priceLabel}
              </span>
              <span className="text-[19px] font-extrabold tabular-nums text-ink">
                {SAMPLE_ACTIVE.priceNumber}
                <span className="ml-0.5 text-[11px] font-bold text-ink">円</span>
              </span>
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[11px]">
              <Badge sample={SAMPLE_ACTIVE} />
              <span className="text-muted">入札 {SAMPLE_ACTIVE.bids}</span>
            </p>
          </div>
        </div>
        <div
          className={`border-t px-3 py-2 text-[11px] leading-5 transition-colors duration-300 ${
            ended ? "border-[#E5C200] bg-[#FFF8D6]/70" : "border-border bg-[#FAF7F2]"
          }`}
        >
          <span className="font-bold" style={{ color: YELLOW_ACCENT }}>
            {ended ? "写真もメモもそのまま残ります" : "自分のメモ"}
          </span>
          <span className="block text-[10px] text-muted">「{SAMPLE_ACTIVE.memo}」</span>
        </div>
      </div>
    </div>
  );
}

// 通知例カード内の価格（表示時に旧価格 86,000円 → 新価格 81,000円 へクロスフェード）
export function PromoPriceDemo() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.35 });
  const [dropped, setDropped] = useState(false);

  useEffect(() => {
    if (reduced) {
      setDropped(true);
      return;
    }
    if (!inView) return;
    const t = window.setTimeout(() => setDropped(true), 600);
    return () => window.clearTimeout(t);
  }, [inView, reduced]);

  return (
    <div ref={ref} className="mt-2">
      <div className="flex min-h-[2.1rem] flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[11px] font-bold" style={{ color: "#6B6560" }}>
          {SAMPLE_ACTIVE.priceLabel}
        </span>
        {dropped ? (
          <span key="after" className="motion-crossfade inline-flex flex-wrap items-baseline gap-x-2">
            <span
              className="text-base font-bold tabular-nums line-through decoration-2"
              style={{ color: "#57534E" }}
            >
              {SAMPLE_ACTIVE.previousPrice}
            </span>
            <span className="text-lg font-bold" style={{ color: "#B45309" }} aria-hidden>
              →
            </span>
            <span className="text-[1.75rem] leading-none font-extrabold tabular-nums text-ink">
              {SAMPLE_ACTIVE.priceNumber}
              <span className="text-sm font-bold text-ink">円</span>
            </span>
          </span>
        ) : (
          <span key="before" className="text-[1.75rem] leading-none font-extrabold tabular-nums text-ink">
            86,000<span className="text-sm font-bold text-ink">円</span>
          </span>
        )}
      </div>
      <div className="mt-3 min-h-[1.85rem]">
        {dropped ? (
          <p
            key="badge"
            className="motion-pop-once inline-flex items-center rounded-full px-3 py-1 text-sm font-bold"
            style={{ background: "#E7F6EC", color: "#046C30" }}
          >
            ↓ {SAMPLE_ACTIVE.dropLabel}
          </p>
        ) : (
          <p className="inline-flex items-center rounded-full bg-stone-100 px-3 py-1 text-xs font-bold text-muted">
            保存時の価格
          </p>
        )}
      </div>
    </div>
  );
}

// アプリの一覧の実カードと同じ構成のサンプル（LandingLineFlow のステップ4などで使用）
export function AppCard() {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="relative aspect-[16/10] w-full overflow-hidden" style={{ background: PHOTO_BG }}>
        <SamplePhoto />
        <span className="absolute right-2.5 bottom-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
          写真{SAMPLE_ACTIVE.photoCount}枚
        </span>
      </div>
      <div className="min-w-0 border-t-2 p-3 pb-3.5" style={{ borderColor: YELLOW }}>
        <p className="text-xs font-medium tracking-wide text-muted">{SAMPLE_ACTIVE.category}</p>
        <h3 className="line-clamp-2 break-words text-[15px] leading-snug font-bold text-ink">{SAMPLE_ACTIVE.titleCard}</h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <p className="flex items-baseline gap-1 leading-none whitespace-nowrap">
            <span className="text-[11px] font-bold text-muted">{SAMPLE_ACTIVE.priceLabel}</span>
            <span className="text-[22px] font-extrabold tabular-nums text-ink">{SAMPLE_ACTIVE.priceNumber}</span>
            <span className="text-xs font-bold text-ink">円</span>
          </p>
          <p className="text-xs whitespace-nowrap text-muted">
            即決 <span className="font-medium tabular-nums text-ink">{SAMPLE_ACTIVE.buyNow}</span>
          </p>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <SpecChip label="入札" value={SAMPLE_ACTIVE.bids} />
          <SpecChip label="送料" value={SAMPLE_ACTIVE.shipping} />
          <SpecChip label="状態" value={SAMPLE_ACTIVE.condition} />
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
          <span className="mr-1 inline-flex shrink-0 items-center rounded-full border border-[#E5C200] bg-[#FFF8D6] px-2 py-0.5 text-[10px] leading-none font-bold text-ink">
            {SAMPLE_ACTIVE.site}
          </span>
          <span className="font-bold text-live">出品中</span>
          <span className="text-muted"> ・ 検討中 ・ {SAMPLE_ACTIVE.prefecture}</span>
        </p>
      </div>
    </div>
  );
}

export function MockHeroCard() {
  return (
    <div
      className="mx-auto w-full max-w-[360px] min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-lg sm:max-w-[380px]"
      aria-label="保存した出品の表示見本"
    >
      <div className="flex items-center justify-between border-b border-black/10 bg-[#ffdc00] px-3.5 py-2 text-[11px] font-bold text-black">
        <span>保存済み · いつでも見返せます</span>
        <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">写真{SAMPLE_ACTIVE.photoCount}枚</span>
      </div>

      <div className="relative aspect-[16/9] overflow-hidden" style={{ background: PHOTO_BG }}>
        <SamplePhoto priority />
        <span className="absolute top-2.5 left-2.5 rounded-full bg-[#008a00] px-2.5 py-0.5 text-[10px] font-bold text-white">
          出品中
        </span>
        <span className="absolute top-2.5 right-2.5 rounded border border-black/15 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-ink">
          {SAMPLE_ACTIVE.site}
        </span>
        <span className="absolute right-2.5 bottom-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
          1 / {SAMPLE_ACTIVE.photoCount}
        </span>
      </div>

      <div className="p-3.5 sm:p-4">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-ink">{SAMPLE_ACTIVE.titleCard}</p>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-y border-border py-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-bold text-muted">{SAMPLE_ACTIVE.priceLabel}</span>
            <span className="text-xl font-extrabold tabular-nums text-ink">{SAMPLE_ACTIVE.price}</span>
          </div>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
            {SAMPLE_ACTIVE.dropLabel}
          </span>
        </div>

        <dl className="mt-2.5 grid grid-cols-2 gap-1.5 text-xs">
          <Spec label="入札" value={SAMPLE_ACTIVE.bids} />
          <Spec label="即決" value={SAMPLE_ACTIVE.buyNow} />
          <Spec label="状態" value={SAMPLE_ACTIVE.condition} />
          <Spec label="送料" value={SAMPLE_ACTIVE.shipping} />
        </dl>
      </div>
    </div>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md bg-background px-2 py-1">
      <dt className="text-[10px] text-muted">{label}</dt>
      <dd className="truncate font-semibold text-ink">{value}</dd>
    </div>
  );
}
