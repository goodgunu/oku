"use client";

import { LISTING_MIN_DROP_OPTIONS, listingMinDropLabel, sanitizeNotifyMinDropYen } from "@/lib/notify-threshold";

export function NotifyThresholdCard({
  value,
  favorite,
  disabled,
  onSave,
}: {
  value?: number;
  favorite?: boolean;
  disabled?: boolean;
  onSave: (value: number | null) => Promise<boolean>;
}) {
  const current = sanitizeNotifyMinDropYen(value);
  const options: { value: number | null; text: string }[] = [
    { value: null, text: "共通の設定" },
    ...LISTING_MIN_DROP_OPTIONS.map((yen) => ({ value: yen as number, text: listingMinDropLabel(yen) })),
  ];

  return (
    <section className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-sm" data-section="notify-threshold">
      <h2 className="text-sm font-bold text-ink">値下げ通知</h2>
      <p className="text-xs leading-5 text-muted">
        {current == null
          ? "この出品の値下げは、一覧の「LINE通知」の共通の条件に合わせてお知らせします。"
          : current === 0
            ? "この出品は、値下げがあるたびにLINEでお知らせします。"
            : `この出品は、${listingMinDropLabel(current)}下がったときだけLINEでお知らせします。`}
        {favorite !== true ? " LINEに届くのは、お気に入り（♥）の出品だけです。" : ""}
      </p>
      <div role="radiogroup" aria-label="この出品の値下げ通知の金額" className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = (option.value ?? undefined) === current;
          return (
            <button
              key={option.text}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => void onSave(option.value)}
              className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs ${
                selected ? "border-[#ffdc00] bg-[#ffdc00] font-bold text-black" : "border-border bg-background font-medium text-ink hover:bg-[#FFF8D6]"
              } disabled:opacity-50`}
              data-threshold={option.value ?? "default"}
            >
              {option.text}
            </button>
          );
        })}
      </div>
    </section>
  );
}
