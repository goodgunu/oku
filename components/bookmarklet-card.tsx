"use client";

import { showToast } from "@/lib/motion/toast";

import { useEffect, useRef, useState } from "react";

export function BookmarkletCard() {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState(
    "javascript:(()=>{location.href='https://oku-bice.vercel.app/?saveUrl='+encodeURIComponent(location.href)})()",
  );

  useEffect(() => {
    const origin = window.location.origin;
    const snippet = `javascript:(()=>{location.href=${JSON.stringify(`${origin}/?saveUrl=`)}+encodeURIComponent(location.href)})()`;
    setCode(snippet);
    if (linkRef.current) {
      linkRef.current.setAttribute("href", snippet);
    }
  }, []);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      showToast("コードをコピーしました");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* ignore */
    }
  }

  return (
    <section
      aria-label="PCブラウザ用ワンクリック保存"
      className="rounded-2xl border border-border bg-card p-4 sm:px-5"
    >
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-bold text-ink">
              PC向け
            </span>
            <h3 className="text-sm font-bold text-ink">ワンクリック保存（ブックマークレット）</h3>
          </div>
          <span className="text-xs text-muted">Chrome・Edge・Safari対応</span>
        </summary>

        <p className="mt-2 text-xs leading-6 text-muted">
          下のボタンをPCブラウザのブックマークバーへドラッグして登録すると、ヤフオク・メルカリ・Yahoo!フリマ・ジモティーの出品ページを開いた状態でワンクリックでおくに保存できます。
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <a
            ref={linkRef}
            href="#bookmarklet"
            onClick={(e) => e.preventDefault()}
            className="inline-flex cursor-grab items-center rounded-full bg-[#ffdc00] px-4 py-2 text-xs font-bold text-black shadow-xs hover:bg-[#f5c400]"
            title="ブックマークバーへドラッグしてください"
          >
            おくに保存
          </a>
          <button
            type="button"
            onClick={() => void copyCode()}
            className="inline-flex items-center rounded-full border border-border bg-background px-3.5 py-2 text-xs font-bold text-ink hover:border-ink"
          >
            {copied ? "コピーしました" : "コードをコピー"}
          </button>
        </div>
      </details>
    </section>
  );
}
