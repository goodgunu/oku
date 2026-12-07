export type ListDensity = "comfortable" | "compact";

export const DENSITY_KEY = "oku-library-density";

export function parseDensity(raw: string | null | undefined): ListDensity {
  return raw === "compact" ? "compact" : "comfortable";
}
