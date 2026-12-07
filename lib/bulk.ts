import { isListingId } from "@/lib/sources";

export type BulkAction = "favorite" | "unfavorite" | "delete" | "pass" | "watch";
export const BULK_MAX = 50;

const ACTIONS: BulkAction[] = ["favorite", "unfavorite", "delete", "pass", "watch"];

/** まとめて操作の入力を確かめる。変なら null（IDは重複を外し、50件まで） */
export function parseBulkRequest(body: unknown): { action: BulkAction; ids: string[] } | null {
  if (!body || typeof body !== "object") return null;
  const { action, ids } = body as { action?: unknown; ids?: unknown };
  if (typeof action !== "string" || !ACTIONS.includes(action as BulkAction)) return null;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > BULK_MAX) return null;
  const clean: string[] = [];
  for (const id of ids) {
    if (typeof id !== "string" || !isListingId(id)) return null;
    if (!clean.includes(id)) clean.push(id);
  }
  return { action: action as BulkAction, ids: clean };
}
