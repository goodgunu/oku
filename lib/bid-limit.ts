import { formatYen } from "@/lib/format";

const MAX_YEN = 99_999_999;

/** 入力を円の整数にする。空はクリア（null）。不正は "invalid" */
export function parseBidLimitYen(raw: unknown): number | null | "invalid" {
  if (raw == null) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 1 || raw > MAX_YEN) return "invalid";
    const n = Math.round(raw);
    return n >= 1 && n <= MAX_YEN ? n : "invalid";
  }
  if (typeof raw !== "string") return "invalid";
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t.replace(/[,，\s円]/g, ""));
  if (!Number.isFinite(n) || n < 1 || n > MAX_YEN) return "invalid";
  return Math.round(n);
}

export type BidLimitCompare = {
  limitYen: number;
  priceYen: number | null;
  status: "no_price" | "under" | "at" | "over";
  diffYen: number | null;
  label: string;
};

/** 現在価格と入札上限の比較。上限が無いときは null */
export function compareBidLimit(
  priceYen: number | null | undefined,
  limitYen: number | null | undefined,
): BidLimitCompare | null {
  if (limitYen == null || !Number.isFinite(limitYen)) return null;
  if (priceYen == null || !Number.isFinite(priceYen)) {
    return {
      limitYen,
      priceYen: null,
      status: "no_price",
      diffYen: null,
      label: `入札上限 ${formatYen(limitYen)}`,
    };
  }
  if (priceYen < limitYen) {
    const diff = limitYen - priceYen;
    return {
      limitYen,
      priceYen,
      status: "under",
      diffYen: diff,
      label: `上限まであと${formatYen(diff)}`,
    };
  }
  if (priceYen === limitYen) {
    return {
      limitYen,
      priceYen,
      status: "at",
      diffYen: 0,
      label: "現在価格が入札上限と同じ",
    };
  }
  const over = priceYen - limitYen;
  return {
    limitYen,
    priceYen,
    status: "over",
    diffYen: over,
    label: `上限を${formatYen(over)}超えています`,
  };
}
