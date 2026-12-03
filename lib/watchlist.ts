import { randomUUID } from "node:crypto";
import { readAppJson, writeAppJson } from "@/lib/store";
import type { WatchKind, WatchRule, WatchSource } from "@/lib/watchlist-shared";

export * from "@/lib/watchlist-shared";

const MAX_WATCH_RULES = 20;

function watchlistKey(folder: string): string {
  return `watchlist/${folder}.json`;
}

export async function listWatchRules(folder: string): Promise<WatchRule[]> {
  const saved = await readAppJson<WatchRule[]>(watchlistKey(folder));
  return Array.isArray(saved) ? saved : [];
}

export async function addWatchRule(
  folder: string,
  input: { kind: WatchKind; query: string; source: WatchSource },
  nowIso = new Date().toISOString(),
): Promise<{ rules: WatchRule[]; added: WatchRule }> {
  const current = await listWatchRules(folder);
  const existing = current.find(
    (r) =>
      r.kind === input.kind &&
      r.source === input.source &&
      r.query.toLowerCase() === input.query.toLowerCase(),
  );
  if (existing) return { rules: current, added: existing };
  const added: WatchRule = {
    id: randomUUID().slice(0, 12),
    kind: input.kind,
    query: input.query,
    source: input.source,
    createdAt: nowIso,
  };
  const next = [added, ...current].slice(0, MAX_WATCH_RULES);
  await writeAppJson(watchlistKey(folder), next);
  return { rules: next, added };
}

export async function deleteWatchRule(folder: string, id: string): Promise<WatchRule[]> {
  const current = await listWatchRules(folder);
  const next = current.filter((r) => r.id !== id);
  await writeAppJson(watchlistKey(folder), next);
  return next;
}
