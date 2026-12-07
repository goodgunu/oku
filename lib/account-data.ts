import { isFolder, lineLinkKey, lineRevKey, normalizeAccountKey, safeLineUserId } from "@/lib/account";
import type { ArchiveRecord } from "@/lib/types";
import type { WatchRule } from "@/lib/watchlist-shared";
import {
  deleteAppJson,
  deleteStoredPrefix,
  listRecords,
  readAppJson,
  unpublishShare,
} from "@/lib/store";
import { listWatchRules } from "@/lib/watchlist";
import { buildAccountExport } from "@/lib/account-data-shared";

export {
  DELETE_ALL_PHRASE,
  buildAccountExport,
  exportFileStamp,
  isDeleteAllConfirmed,
  type AccountExportPayload,
} from "@/lib/account-data-shared";

export async function collectAccountExport(
  folder: string,
  nowIso = new Date().toISOString(),
) {
  if (!isFolder(folder)) {
    return buildAccountExport({ listings: [] as ArchiveRecord[], watchlist: [] as WatchRule[], exportedAt: nowIso });
  }
  const [listings, watchlist, notifySettings, notifyHistory] = await Promise.all([
    listRecords(folder),
    listWatchRules(folder).catch(() => []),
    readAppJson(`notify/settings/${folder}.json`).catch(() => null),
    readAppJson(`notify/history/${folder}.json`).catch(() => null),
  ]);
  return buildAccountExport({
    listings,
    watchlist,
    notifySettings,
    notifyHistory,
    exportedAt: nowIso,
  });
}

type LineRev = { lineUserId?: string; email?: string };

/** LINE連携の対応表だけ消す（通知の処理コードは触らない） */
async function unlinkLineRecords(accountKey: string): Promise<void> {
  const normalized = normalizeAccountKey(accountKey);
  if (!normalized) return;
  const rev = await readAppJson<LineRev>(lineRevKey(normalized)).catch(() => null);
  const fromRev = rev?.lineUserId && safeLineUserId(rev.lineUserId) ? rev.lineUserId : "";
  const fromSelf = normalized.startsWith("line:") ? normalized.slice("line:".length).trim() : "";
  const lineUserId = fromRev || (safeLineUserId(fromSelf) ? fromSelf : "");
  if (lineUserId) await deleteAppJson(lineLinkKey(lineUserId));
  await deleteAppJson(lineRevKey(normalized));
}

export type DeleteAllResult = {
  listingCount: number;
  shareCount: number;
};

/**
 * その人の保存データ（出品・写真・ウォッチ・共有ページ・通知の控え・LINE連携）を消す。
 * ログインそのもの（Clerk など）は残る。
 */
export async function deleteAllAccountData(folder: string, accountKey: string): Promise<DeleteAllResult> {
  if (!isFolder(folder)) return { listingCount: 0, shareCount: 0 };

  const listings = await listRecords(folder).catch(() => []);
  let shareCount = 0;
  for (const item of listings) {
    try {
      await unpublishShare(folder, item.id);
      shareCount += 1;
    } catch {
      // 共有が無くても出品本体は消す
    }
  }

  await Promise.all([
    deleteStoredPrefix(`records/${folder}/`),
    deleteStoredPrefix(`photos/${folder}/`),
    deleteStoredPrefix(`share-by-listing/${folder}/`),
    deleteStoredPrefix(`notify/queue/${folder}/`),
    deleteAppJson(`notify/settings/${folder}.json`),
    deleteAppJson(`notify/history/${folder}.json`),
    deleteAppJson(`watchlist/${folder}.json`),
    unlinkLineRecords(accountKey),
  ]);

  return { listingCount: listings.length, shareCount };
}
