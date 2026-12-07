import { formatYen } from "@/lib/format";
import { parseBidLimitYen } from "@/lib/bid-limit";

/** 値下げ待ちの目標価格。入札上限と同じ円の整数ルールを使う */
export const parseTargetPriceYen = parseBidLimitYen;

export type TargetPriceCompare = {
  targetYen: number;
  priceYen: number | null;
  status: "no_price" | "waiting" | "reached";
  diffYen: number | null;
  label: string;
};

/** 現在価格と「この値段まで下がったら」の比較。目標が無いときは null */
export function compareTargetPrice(
  priceYen: number | null | undefined,
  targetYen: number | null | undefined,
): TargetPriceCompare | null {
  if (targetYen == null || !Number.isFinite(targetYen)) return null;
  if (priceYen == null || !Number.isFinite(priceYen)) {
    return {
      targetYen,
      priceYen: null,
      status: "no_price",
      diffYen: null,
      label: `値下げ待ち ${formatYen(targetYen)}`,
    };
  }
  if (priceYen <= targetYen) {
    const under = targetYen - priceYen;
    return {
      targetYen,
      priceYen,
      status: "reached",
      diffYen: under,
      label: under === 0 ? `目標の ${formatYen(targetYen)} に届きました` : `目標より ${formatYen(under)} 安いです`,
    };
  }
  return {
    targetYen,
    priceYen,
    status: "waiting",
    diffYen: priceYen - targetYen,
    label: `目標まであと ${formatYen(priceYen - targetYen)}`,
  };
}

type PriceTarget = { priceYen?: number | null; targetPriceYen?: number };

/**
 * 前回の価格が目標より高く、今回の価格が目標以下になったときだけ true。
 * すでに目標以下のままなら繰り返さない。通知の通数は増やさない（朝の1通に載せるだけ）。
 */
export function crossedTargetPrice(before: PriceTarget, after: PriceTarget): boolean {
  const target = after.targetPriceYen;
  const afterYen = after.priceYen;
  const beforeYen = before.priceYen;
  if (target == null || afterYen == null || beforeYen == null) return false;
  if (!Number.isFinite(target) || !Number.isFinite(afterYen) || !Number.isFinite(beforeYen)) return false;
  return beforeYen > target && afterYen <= target;
}
