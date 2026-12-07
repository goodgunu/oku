"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDateTimeJst } from "@/lib/format";
import type { NotifyHistoryEntry } from "@/lib/notify";
import { guardOnceClick } from "@/lib/once-click";

type Props = {
  lastCheckedAt?: string | null;
  checkedCount?: number;
  totalCount?: number;
};

type ApiResponse = {
  enabled?: boolean;
  minDropYen?: number;
  remindEndingHours?: number;
  quietStartHour?: number | null;
  quietEndHour?: number | null;
  lineLinked?: boolean;
  history?: NotifyHistoryEntry[];
};

type State = {
  loading: boolean;
  enabled: boolean;
  minDropYen: number;
  remindEndingHours: number;
  quietStartHour: number | null;
  quietEndHour: number | null;
  lineLinked: boolean;
  saving: boolean;
  savedNote: string;
  history: NotifyHistoryEntry[];
};

const DROP_OPTIONS = [
  { value: 0, label: "すべての値下げ" },
  { value: 500, label: "500円以上の値下げ" },
  { value: 1000, label: "1,000円以上の値下げ" },
  { value: 3000, label: "3,000円以上の値下げ" },
  { value: 5000, label: "5,000円以上の値下げ" },
  { value: 10000, label: "10,000円以上の値下げ" },
];

const REMIND_OPTIONS = [
  { value: 0, label: "オフ" },
  { value: 24, label: "終了24時間前" },
  { value: 6, label: "終了6時間前" },
];

const QUIET_PRESETS = [
  { value: "none", label: "設定しない", start: null, end: null },
  { value: "22-7", label: "22:00〜翌7:00（夜間オフ）", start: 22, end: 7 },
  { value: "23-8", label: "23:00〜翌8:00（夜間オフ）", start: 23, end: 8 },
  { value: "0-7", label: "0:00〜7:00（深夜オフ）", start: 0, end: 7 },
] as const;

function quietPresetKey(start: number | null, end: number | null): string {
  if (start == null || end == null) return "none";
  const found = QUIET_PRESETS.find((p) => p.start === start && p.end === end);
  return found ? found.value : "none";
}

export function NotifySettingCard({ lastCheckedAt = null, checkedCount = 0, totalCount = 0 }: Props) {
  const [state, setState] = useState<State>({
    loading: true,
    enabled: true,
    minDropYen: 0,
    remindEndingHours: 0,
    quietStartHour: null,
    quietEndHour: null,
    lineLinked: false,
    saving: false,
    savedNote: "",
    history: [],
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notify", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ApiResponse | null) => {
        if (cancelled || !data) return;
        setState({
          loading: false,
          enabled: data.enabled ?? true,
          minDropYen: data.minDropYen ?? 0,
          remindEndingHours: data.remindEndingHours ?? 0,
          quietStartHour: data.quietStartHour ?? null,
          quietEndHour: data.quietEndHour ?? null,
          lineLinked: Boolean(data.lineLinked),
          saving: false,
          savedNote: "",
          history: Array.isArray(data.history) ? data.history : [],
        });
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function savePatch(patch: Record<string, unknown>, note = "保存しました") {
    setState((s) => ({ ...s, saving: true, savedNote: "" }));
    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = (await res.json()) as ApiResponse;
        setState((s) => ({
          ...s,
          loading: false,
          enabled: data.enabled ?? s.enabled,
          minDropYen: data.minDropYen ?? s.minDropYen,
          remindEndingHours: data.remindEndingHours ?? s.remindEndingHours,
          quietStartHour: data.quietStartHour ?? null,
          quietEndHour: data.quietEndHour ?? null,
          lineLinked: Boolean(data.lineLinked),
          saving: false,
          savedNote: note,
          history: Array.isArray(data.history) ? data.history : s.history,
        }));
      } else {
        setState((s) => ({ ...s, saving: false, savedNote: "保存できませんでした" }));
      }
    } catch {
      setState((s) => ({ ...s, saving: false, savedNote: "通信に失敗しました" }));
    }
  }

  const lastCheckedLabel = formatDateTimeJst(lastCheckedAt);
  const conditionBadges: string[] = [];
  if (state.minDropYen > 0) conditionBadges.push(`${state.minDropYen.toLocaleString("ja-JP")}円以上の値下げ`);
  if (state.remindEndingHours > 0) conditionBadges.push(`終了${state.remindEndingHours}時間前`);
  if (state.quietStartHour != null && state.quietEndHour != null) {
    conditionBadges.push(`オフ ${state.quietStartHour}:00〜${state.quietEndHour}:00`);
  }

  return (
    <section
      id="notify-setting"
      aria-label="LINEでのお知らせ設定と巡回ログ"
      className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:px-5"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold text-white"
              style={{ background: "#06C755" }}
            >
              LINE通知
            </span>
            <h3 className="text-sm font-bold text-ink">値下げ・終了をLINEでお知らせ</h3>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted">
            お気に入りに登録した出品が値下げされたり、出品終了になったとき、1日1通にまとめてLINEでお知らせします。
          </p>
        </div>

        {state.loading ? (
          <span className="shrink-0 text-xs text-muted">読み込み中…</span>
        ) : !state.lineLinked ? (
          <a
            href="/api/auth/line-login?link=1&next=%2F"
            onClick={guardOnceClick}
            className="motion-crossfade motion-press inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-xs"
            style={{ background: "#06C755" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon-line.png" alt="" width={18} height={18} className="size-4" />
            LINEで受け取る
          </a>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={state.enabled}
            disabled={state.saving}
            onClick={() => void savePatch({ enabled: !state.enabled }, "")}
            className="motion-crossfade motion-press inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-border px-3 py-1.5 text-xs font-bold disabled:opacity-50 sm:self-center"
            style={
              state.enabled
                ? { background: "#EAFBF0", borderColor: "#06C755", color: "#057A35" }
                : { background: "#F4F4F5", color: "#52525B" }
            }
          >
            <span
              key={state.enabled ? "on" : "off"}
              className="motion-pop inline-block size-2.5 rounded-full"
              style={{ background: state.enabled ? "#06C755" : "#A1A1AA" }}
            />
            {state.enabled ? "お知らせ ON" : "お知らせ OFF"}
          </button>
        )}
      </div>

      {/* 通知条件のカスタマイズ */}
      {!state.loading && (
        <details className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 text-xs">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 font-bold text-ink">
            <span>通知条件をカスタマイズ</span>
            <span className="font-normal text-muted">
              {conditionBadges.length > 0 ? conditionBadges.join("・") : "標準設定（すべての値下げ）"}
            </span>
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="block font-bold text-ink">値下げ額のしきい値</span>
              <select
                value={state.minDropYen}
                disabled={state.saving}
                onChange={(e) => void savePatch({ minDropYen: Number(e.target.value) })}
                className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-ink"
              >
                {DROP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block font-bold text-ink">終了前リマインド</span>
              <select
                value={state.remindEndingHours}
                disabled={state.saving}
                onChange={(e) => void savePatch({ remindEndingHours: Number(e.target.value) })}
                className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-ink"
              >
                {REMIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block font-bold text-ink">通知オフ時間帯（日本時間）</span>
              <select
                value={quietPresetKey(state.quietStartHour, state.quietEndHour)}
                disabled={state.saving}
                onChange={(e) => {
                  const preset = QUIET_PRESETS.find((p) => p.value === e.target.value) ?? QUIET_PRESETS[0];
                  void savePatch({ quietStartHour: preset.start, quietEndHour: preset.end });
                }}
                className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-ink"
              >
                {QUIET_PRESETS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {state.savedNote && (
            <p className="mt-2 font-bold text-emerald-700" role="status">
              {state.savedNote}
            </p>
          )}
        </details>
      )}

      {/* 巡回・通知の稼働ログ */}
      <div className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-ink">
            <span
              className={`inline-block size-2 rounded-full ${lastCheckedLabel ? "bg-live" : "bg-amber-400"}`}
              aria-hidden="true"
            />
            <span className="font-bold">巡回チェック</span>
            {lastCheckedLabel ? (
              <span className="tabular-nums text-muted">
                最終 {lastCheckedLabel}（{checkedCount}/{totalCount}件確認済み）
              </span>
            ) : (
              <span className="text-muted">毎日自動で巡回チェックを行います</span>
            )}
          </div>
          {!state.loading && (
            <span className="text-muted tabular-nums">通知履歴 {state.history.length}件</span>
          )}
        </div>

        {!state.loading && (
          <details className="mt-2 border-t border-border/70 pt-2">
            <summary className="cursor-pointer font-bold text-ink hover:underline">
              通知履歴を見る（直近{state.history.length}件）
            </summary>
            {state.history.length === 0 ? (
              <p className="mt-2 leading-5 text-muted">
                まだ通知履歴はありません。お気に入り登録した出品の値下げや終了を検知してLINE送信すると、ここに記録が残ります。
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {state.history.slice(0, 10).map((entry, idx) => (
                  <li
                    key={`${entry.sentAt}-${idx}`}
                    className="rounded-lg border border-border bg-card px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-ink tabular-nums">
                        {formatDateTimeJst(entry.sentAt) ?? entry.dateKey}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {entry.dropCount > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                            値下げ {entry.dropCount}件
                          </span>
                        )}
                        {(entry.endingSoonCount ?? 0) > 0 && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                            まもなく終了 {entry.endingSoonCount}件
                          </span>
                        )}
                        {entry.endedCount > 0 && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-bold text-stone-700">
                            終了 {entry.endedCount}件
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            entry.status === "sent"
                              ? "bg-[#EAFBF0] text-[#057A35]"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {entry.status === "sent" ? "送信済み" : "送信失敗"}
                        </span>
                      </div>
                    </div>
                    {entry.items.length > 0 && (
                      <ul className="mt-1.5 space-y-1">
                        {entry.items.map((it, i) => (
                          <li key={`${it.listingId}-${i}`} className="flex flex-wrap items-baseline justify-between gap-2 text-muted">
                            <Link
                              href={`/listings/${it.listingId}`}
                              className="truncate font-medium text-ink underline decoration-border underline-offset-2 hover:decoration-ink"
                            >
                              {it.name}
                            </Link>
                            <span className="shrink-0 tabular-nums">{it.summary}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </details>
        )}
      </div>
    </section>
  );
}
