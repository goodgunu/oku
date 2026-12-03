"use client";

import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";

const DISMISS_KEY = "oku_install_guide_dismissed";

export function InstallGuide({ variant = "section" }: { variant?: "section" | "compact" }) {
  const [os, setOs] = useState<"ios" | "android">("ios");
  const [standalone, setStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(variant === "section");

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setStandalone(isStandalone);
    if (/android/i.test(window.navigator.userAgent)) {
      setOs("android");
    }
    if (variant === "compact") {
      try {
        if (window.localStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
      } catch {
        // ignore
      }
    }
  }, [variant]);

  if (standalone || (variant === "compact" && dismissed)) return null;

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  const steps =
    os === "ios"
      ? [
          "Safari で「おく」のページを開く",
          "画面下の共有ボタン（□に↑）をタップ",
          "「ホーム画面に追加」を選び、右上の「追加」をタップ",
        ]
      : [
          "Chrome で「おく」のページを開く",
          "右上のメニュー（︙）をタップ",
          "「ホーム画面に追加」（または「アプリをインストール」）をタップ",
        ];

  if (variant === "compact") {
    return (
      <section className="rounded-2xl border border-border bg-card p-3.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-bold text-ink"
          >
            <Smartphone className="size-4 shrink-0 text-amber-700" aria-hidden />
            <span className="truncate">ホーム画面に追加するとアプリのようにすぐ開けます</span>
            <span className="shrink-0 text-muted">{open ? "閉じる" : "手順を見る"}</span>
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="案内を閉じる"
            className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-background hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {open && (
          <div className="mt-3 space-y-2.5 border-t border-border pt-3">
            <div className="inline-flex rounded-full border border-border bg-background p-0.5 text-[11px] font-bold" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={os === "ios"}
                onClick={() => setOs("ios")}
                className={`rounded-full px-3 py-1 transition ${
                  os === "ios" ? "bg-[#ffdc00] text-black" : "text-muted hover:text-ink"
                }`}
              >
                iPhone（Safari）
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={os === "android"}
                onClick={() => setOs("android")}
                className={`rounded-full px-3 py-1 transition ${
                  os === "android" ? "bg-[#ffdc00] text-black" : "text-muted hover:text-ink"
                }`}
              >
                Android（Chrome）
              </button>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-xs leading-5 text-ink/85">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}
      </section>
    );
  }

  return (
    <section id="home-screen" className="mx-auto max-w-6xl px-4 py-2 sm:px-7">
      <div className="rounded-3xl border border-border bg-card p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold" style={{ color: "#92400E" }}>
              スマホで便利に使う
            </p>
            <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
              ホーム画面に追加して、アプリのようにすぐ開く
            </h2>
          </div>
          <div className="inline-flex rounded-full border border-border bg-background p-0.5 text-xs font-bold" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={os === "ios"}
              onClick={() => setOs("ios")}
              className={`rounded-full px-3.5 py-1.5 transition ${
                os === "ios" ? "bg-[#ffdc00] text-black" : "text-muted hover:text-ink"
              }`}
            >
              iPhone（Safari）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={os === "android"}
              onClick={() => setOs("android")}
              className={`rounded-full px-3.5 py-1.5 transition ${
                os === "android" ? "bg-[#ffdc00] text-black" : "text-muted hover:text-ink"
              }`}
            >
              Android（Chrome）
            </button>
          </div>
        </div>
        <ol className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step} className="flex items-start gap-2.5 rounded-2xl border border-border bg-[#FAF7F2] p-3.5 text-xs leading-5 text-ink">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#ffdc00] text-xs font-extrabold text-black">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
