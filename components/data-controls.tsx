"use client";

import { useState } from "react";
import Link from "next/link";
import { showToast } from "@/lib/motion";
import { DELETE_ALL_PHRASE } from "@/lib/account-data-shared";

export function DataControls({ listingCount }: { listingCount: number }) {
  const [exporting, setExporting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function exportAll() {
    if (exporting) return;
    setExporting(true);
    setError("");
    try {
      const res = await fetch("/api/account/export", { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(data?.message || "書き出せませんでした。");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const dispo = res.headers.get("Content-Disposition") || "";
      const matched = dispo.match(/filename="([^"]+)"/);
      a.href = url;
      a.download = matched?.[1] || "oku-data.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast("保存データを書き出しました");
    } catch (err) {
      setError(err instanceof Error ? err.message : "書き出せませんでした。");
    } finally {
      setExporting(false);
    }
  }

  async function deleteAll() {
    if (deleting) return;
    if (phrase.trim() !== DELETE_ALL_PHRASE) {
      setError(`確認のため、${DELETE_ALL_PHRASE} と入力してください。`);
      return;
    }
    setDeleting(true);
    setError("");
    try {
      const res = await fetch("/api/account/data", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: phrase.trim() }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(data?.message || "削除できませんでした。");
      }
      showToast(data?.message || "保存データを削除しました");
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "削除できませんでした。");
      setDeleting(false);
    }
  }

  return (
    <section aria-label="データの書き出しと削除" className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:px-5">
      <div>
        <h3 className="text-sm font-bold text-ink">データの書き出しと削除</h3>
        <p className="mt-1 text-xs leading-5 text-muted">
          保存した出品・メモ・タグ・ウォッチを、JSONファイルとしてまとめて書き出せます。一覧上の「CSVを書き出す」「印刷用に開く」も使えます。詳しくは{" "}
          <Link href="/faq" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
            よくある質問
          </Link>
          と
          <Link href="/privacy" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
            プライバシーポリシー
          </Link>
          をご覧ください。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={exportAll}
          disabled={exporting}
          className="motion-press inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-xs font-bold text-ink hover:bg-[#FFF8D6] disabled:opacity-60"
        >
          {exporting ? "書き出し中…" : "すべて書き出す"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirmOpen((v) => !v);
            setPhrase("");
            setError("");
          }}
          className="inline-flex h-9 items-center rounded-full border border-red-200 bg-white px-4 text-xs font-bold text-red-700 hover:bg-red-50"
        >
          保存データをすべて消す
        </button>
      </div>

      {confirmOpen && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-3">
          <p className="text-xs leading-5 text-ink">
            保存した出品{listingCount > 0 ? `（今の${listingCount}件）` : ""}・写真・メモ・タグ・ウォッチ・共有ページはすぐに消え、元に戻せません。ログインそのものは残ります。ログインも消したいときは、お問い合わせからご連絡ください。
          </p>
          <label className="block text-xs font-bold text-ink" htmlFor="delete-all-confirm">
            確認のため「{DELETE_ALL_PHRASE}」と入力
          </label>
          <input
            id="delete-all-confirm"
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            autoComplete="off"
            className="h-9 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={deleteAll}
              disabled={deleting || phrase.trim() !== DELETE_ALL_PHRASE}
              className="inline-flex h-9 items-center rounded-full bg-red-700 px-4 text-xs font-bold text-white disabled:opacity-50"
            >
              {deleting ? "削除中…" : "本当にすべて消す"}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                setPhrase("");
                setError("");
              }}
              className="inline-flex h-9 items-center rounded-full border border-border bg-white px-4 text-xs font-bold text-ink"
            >
              やめる
            </button>
          </div>
        </div>
      )}

      {error ? <p className="text-xs font-bold text-red-700">{error}</p> : null}
    </section>
  );
}
