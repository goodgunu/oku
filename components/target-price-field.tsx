"use client";

import { useState } from "react";
import { compareTargetPrice, parseTargetPriceYen } from "@/lib/target-price";

export function TargetPriceField({
  priceYen,
  targetPriceYen,
  favorite,
  disabled,
  onSave,
}: {
  priceYen: number | null | undefined;
  targetPriceYen?: number;
  favorite?: boolean;
  disabled?: boolean;
  onSave: (value: number | null) => Promise<boolean>;
}) {
  const nextInput = targetPriceYen != null ? String(targetPriceYen) : "";
  const [input, setInput] = useState(nextInput);
  const [synced, setSynced] = useState(nextInput);
  const [error, setError] = useState("");
  if (nextInput !== synced) {
    setSynced(nextInput);
    setInput(nextInput);
  }

  const compared = compareTargetPrice(priceYen, targetPriceYen ?? null);
  const tone =
    compared?.status === "reached" ? "text-emerald-800" : compared?.status === "waiting" ? "text-ink" : "text-muted";

  async function save() {
    setError("");
    const parsed = parseTargetPriceYen(input);
    if (parsed === "invalid") {
      setError("1円以上の整数で入力してください。");
      return;
    }
    const ok = await onSave(parsed);
    if (!ok) setError("保存できませんでした。");
  }

  async function clear() {
    setError("");
    setInput("");
    const ok = await onSave(null);
    if (!ok) setError("削除できませんでした。");
  }

  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-background px-3 py-2.5">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold text-muted">値下げ待ちの目標価格</span>
          <span className="mt-1 flex items-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="例：8000"
              disabled={disabled}
              className="h-9 w-full min-w-0 rounded-md border border-border bg-card px-2.5 text-sm font-bold tabular-nums text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#ffdc00] disabled:opacity-50"
            />
            <span className="shrink-0 text-xs font-bold text-muted">円</span>
          </span>
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => void save()}
          className="inline-flex h-9 items-center rounded-full bg-[#ffdc00] px-3 text-xs font-bold text-black hover:bg-[#f5c400] disabled:opacity-50"
        >
          保存
        </button>
        {targetPriceYen != null ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => void clear()}
            className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3 text-xs font-bold text-muted hover:text-ink disabled:opacity-50"
          >
            消す
          </button>
        ) : null}
      </div>
      {error ? <p className="text-xs font-bold text-red-700">{error}</p> : null}
      {compared ? (
        <p className={`text-xs font-bold ${tone}`}>{compared.label}</p>
      ) : (
        <p className="text-xs text-muted">この値段まで下がったら、朝のLINEの1通に載せます。新しい通知は増えません。</p>
      )}
      {targetPriceYen != null && !favorite ? (
        <p className="text-xs text-muted">LINEで知らせるには、お気に入り（♥）に入れてください。</p>
      ) : null}
    </div>
  );
}
