"use client";

import { useState } from "react";
import { formatYen } from "@/lib/format";
import { defaultPaidYen, parsePaidYen, parsePurchasedAt, todayJstDateKey } from "@/lib/purchase";

export function PurchaseMemoField({
  priceYen,
  finalPriceYen,
  paidYen,
  purchasedAt,
  bought,
  disabled,
  onSave,
}: {
  priceYen?: number | null;
  finalPriceYen?: number | null;
  paidYen?: number;
  purchasedAt?: string;
  bought?: boolean;
  disabled?: boolean;
  onSave: (value: { paidYen: number | null; purchasedAt: string | null; markBought: boolean }) => Promise<boolean>;
}) {
  const suggestion = defaultPaidYen({ priceYen: priceYen ?? null, finalPriceYen: finalPriceYen ?? null, paidYen: undefined });
  const amountKey = paidYen != null ? String(paidYen) : "";
  const dateKey = purchasedAt || "";
  const [amount, setAmount] = useState(amountKey);
  const [date, setDate] = useState(dateKey);
  const [synced, setSynced] = useState({ amountKey, dateKey });
  const [error, setError] = useState("");
  if (amountKey !== synced.amountKey || dateKey !== synced.dateKey) {
    setSynced({ amountKey, dateKey });
    setAmount(amountKey);
    setDate(dateKey);
  }

  async function save() {
    setError("");
    const parsedYen = parsePaidYen(amount);
    if (parsedYen === "invalid") {
      setError("支払った金額は1円以上の整数で入力してください。");
      return;
    }
    const parsedDate = parsePurchasedAt(date || (parsedYen != null ? todayJstDateKey() : ""));
    if (parsedDate === "invalid") {
      setError("購入日を正しく入力してください。");
      return;
    }
    if (parsedYen == null && parsedDate != null) {
      setError("支払った金額を入力してください。");
      return;
    }
    const ok = await onSave({
      paidYen: parsedYen,
      purchasedAt: parsedYen == null ? null : parsedDate,
      markBought: parsedYen != null,
    });
    if (!ok) setError("保存できませんでした。");
  }

  async function clear() {
    setError("");
    setAmount("");
    setDate("");
    const ok = await onSave({ paidYen: null, purchasedAt: null, markBought: false });
    if (!ok) setError("削除できませんでした。");
  }

  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-background px-3 py-2.5">
      <p className="text-[11px] font-bold text-muted">家計メモ（買ったとき）</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="block text-[11px] text-muted">支払った金額</span>
          <span className="mt-1 flex items-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={suggestion != null ? `例：${suggestion}` : "例：8000"}
              disabled={disabled}
              className="h-9 w-full min-w-0 rounded-md border border-border bg-card px-2.5 text-sm font-bold tabular-nums text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#ffdc00] disabled:opacity-50"
            />
            <span className="shrink-0 text-xs font-bold text-muted">円</span>
          </span>
        </label>
        <label className="w-full min-w-0 basis-full sm:w-[11rem] sm:basis-auto">
          <span className="block text-[11px] text-muted">買った日</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={disabled}
            className="mt-1 h-9 w-full rounded-md border border-border bg-card px-2.5 text-sm font-bold text-ink outline-none focus:border-ink focus:ring-2 focus:ring-[#ffdc00] disabled:opacity-50"
          />
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => void save()}
          className="inline-flex h-9 items-center rounded-full bg-[#ffdc00] px-3 text-xs font-bold text-black hover:bg-[#f5c400] disabled:opacity-50"
        >
          保存
        </button>
        {paidYen != null ? (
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
      {paidYen != null ? (
        <p className="text-xs font-bold text-emerald-800">
          {formatYen(paidYen)}
          {purchasedAt ? `（${purchasedAt.replace(/-/g, "/")}）` : ""} を家計メモに入れています
          {!bought ? "。検討の状態は「落札・購入した」になっていません。" : ""}
        </p>
      ) : (
        <p className="text-xs text-muted">実際に支払った金額と日付を書くと、一覧の月ごとの合計に入ります。保存すると「落札・購入した」にもします。</p>
      )}
    </div>
  );
}
