"use client";

import { useState } from "react";
import { compareBidLimit, parseBidLimitYen } from "@/lib/bid-limit";
import { formatYen } from "@/lib/format";

export function BidLimitField({
  priceYen,
  bidLimitYen,
  disabled,
  onSave,
}: {
  priceYen: number | null | undefined;
  bidLimitYen?: number;
  disabled?: boolean;
  onSave: (value: number | null) => Promise<boolean>;
}) {
  const nextInput = bidLimitYen != null ? String(bidLimitYen) : "";
  const [input, setInput] = useState(nextInput);
  const [synced, setSynced] = useState(nextInput);
  const [error, setError] = useState("");
  if (nextInput !== synced) {
    setSynced(nextInput);
    setInput(nextInput);
  }

  const compared = compareBidLimit(priceYen, bidLimitYen ?? null);
  const tone =
    compared?.status === "over"
      ? "text-red-700"
      : compared?.status === "under" || compared?.status === "at"
        ? "text-emerald-800"
        : "text-muted";

  async function save() {
    setError("");
    const parsed = parseBidLimitYen(input);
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
          <span className="block text-[11px] font-bold text-muted">入札上限メモ</span>
          <span className="mt-1 flex items-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="例：12000"
              className="h-9 w-full min-w-0 rounded-lg border border-border bg-card px-2.5 text-sm tabular-nums text-ink"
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
        {bidLimitYen != null ? (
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
        <p className={`text-xs font-bold ${tone}`}>
          {compared.label}
          {compared.status !== "no_price" ? `（上限 ${formatYen(compared.limitYen)}）` : ""}
        </p>
      ) : (
        <p className="text-xs text-muted">買える上限の目安を書いておくと、現在価格と比べられます。</p>
      )}
    </div>
  );
}
