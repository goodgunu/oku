"use client";

import {
  CONDITION_RANK_LABELS,
  CONDITION_RANKS,
  effectiveConditionRank,
  inferConditionRank,
} from "@/lib/condition-rank";
import type { ConditionRank } from "@/lib/types";

export function ConditionRankField({
  condition,
  conditionRank,
  disabled,
  onSave,
}: {
  condition?: string;
  conditionRank?: ConditionRank;
  disabled?: boolean;
  onSave: (value: ConditionRank | null) => Promise<boolean>;
}) {
  const inferred = inferConditionRank(condition);
  const current = effectiveConditionRank({ condition, conditionRank });
  const userSet = conditionRank != null;

  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-background px-3 py-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold text-muted">状態ランク</p>
        {userSet ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => void onSave(null)}
            className="text-[11px] font-bold text-muted underline hover:text-ink disabled:opacity-50"
          >
            出品ページの記載に戻す
          </button>
        ) : null}
      </div>
      <div role="radiogroup" aria-label="状態ランク" className="flex flex-wrap gap-1.5">
        {CONDITION_RANKS.map((rank) => {
          const active = current === rank;
          return (
            <button
              key={rank}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => void onSave(rank)}
              className={`inline-flex h-8 items-center rounded-full border px-2.5 text-[11px] font-bold transition ${
                active
                  ? "border-[#ffdc00] bg-[#ffdc00] text-black"
                  : "border-border bg-card text-muted hover:text-ink"
              } disabled:opacity-50`}
            >
              {CONDITION_RANK_LABELS[rank]}
            </button>
          );
        })}
      </div>
      {condition ? (
        <p className="text-xs text-muted">
          出品ページの記載：{condition}
          {!userSet && inferred ? `（${CONDITION_RANK_LABELS[inferred]} としています）` : ""}
        </p>
      ) : (
        <p className="text-xs text-muted">出品ページに状態の記載が無いので、自分で選べます。</p>
      )}
    </div>
  );
}
