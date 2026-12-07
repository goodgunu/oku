/** 保存データをすべて消すときに、画面で打ち込んでもらう確認の文言 */
export const DELETE_ALL_PHRASE = "すべて消す";

export function isDeleteAllConfirmed(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const confirm = (body as { confirm?: unknown }).confirm;
  return typeof confirm === "string" && confirm.trim() === DELETE_ALL_PHRASE;
}

export type AccountExportPayload<TListing = unknown, TWatch = unknown> = {
  app: "おく";
  exportedAt: string;
  listings: TListing[];
  watchlist: TWatch[];
  notifySettings: unknown | null;
  notifyHistory: unknown | null;
};

export function buildAccountExport<TListing, TWatch>(input: {
  listings: ReadonlyArray<TListing>;
  watchlist: ReadonlyArray<TWatch>;
  notifySettings?: unknown | null;
  notifyHistory?: unknown | null;
  exportedAt: string;
}): AccountExportPayload<TListing, TWatch> {
  return {
    app: "おく",
    exportedAt: input.exportedAt,
    listings: [...input.listings],
    watchlist: [...input.watchlist],
    notifySettings: input.notifySettings ?? null,
    notifyHistory: input.notifyHistory ?? null,
  };
}

export function exportFileStamp(iso = new Date().toISOString()): string {
  const ms = Date.parse(iso);
  const d = Number.isNaN(ms) ? new Date() : new Date(ms);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year")}${pick("month")}${pick("day")}`;
}
