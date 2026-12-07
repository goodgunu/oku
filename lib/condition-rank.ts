import type { ConditionRank } from "@/lib/types";

export const CONDITION_RANKS: ConditionRank[] = [
  "new",
  "like_new",
  "no_visible_damage",
  "some_damage",
  "damaged",
  "junk",
];

export const CONDITION_RANK_LABELS: Record<ConditionRank, string> = {
  new: "新品",
  like_new: "未使用に近い",
  no_visible_damage: "目立つ傷なし",
  some_damage: "やや傷あり",
  damaged: "傷あり",
  junk: "ジャンク",
};

const RANK_SET = new Set<string>(CONDITION_RANKS);

export function isConditionRank(value: unknown): value is ConditionRank {
  return typeof value === "string" && RANK_SET.has(value);
}

export function parseConditionRank(raw: unknown): ConditionRank | null | "invalid" {
  if (raw == null) return null;
  if (typeof raw !== "string") return "invalid";
  const t = raw.trim();
  if (!t) return null;
  return isConditionRank(t) ? t : "invalid";
}

/** 出品ページから取り込んだ状態の文言を、6段階のどれかに当てる。分からなければ null */
export function inferConditionRank(condition: string | null | undefined): ConditionRank | null {
  const text = (condition || "").normalize("NFKC").trim();
  if (!text) return null;

  // より具体的な言い回しを先に見る（「未使用に近い」を「未使用」より先、など）
  const rules: Array<{ rank: ConditionRank; pattern: RegExp }> = [
    { rank: "junk", pattern: /ジャンク|全体的に状態が悪い|動作未確認|破損|壊れ/ },
    { rank: "like_new", pattern: /未使用に近い|新品に近い|ほぼ未使用|新品同様|未使用品に近い/ },
    { rank: "some_damage", pattern: /やや傷|やや汚れ|軽い傷|小傷|少し傷/ },
    { rank: "no_visible_damage", pattern: /目立った傷や汚れなし|目立つ傷なし|目立った傷なし|傷や汚れなし|極美品|超美品|美品/ },
    { rank: "damaged", pattern: /傷や汚れあり|傷あり|汚れあり|難あり|使用感/ },
    { rank: "new", pattern: /新品|未使用|未開封/ },
  ];
  for (const rule of rules) {
    if (rule.pattern.test(text)) return rule.rank;
  }
  return null;
}

/** 自分で付けたランクを優先し、なければ出品ページの文言から推定する */
export function effectiveConditionRank(record: {
  conditionRank?: ConditionRank;
  condition?: string;
}): ConditionRank | null {
  if (record.conditionRank && isConditionRank(record.conditionRank)) return record.conditionRank;
  return inferConditionRank(record.condition);
}

export function conditionRankLabel(rank: ConditionRank | null | undefined): string {
  return rank ? CONDITION_RANK_LABELS[rank] : "";
}
