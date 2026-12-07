import type { ArchiveRecord } from "@/lib/types";

const PRODID = "-//oku//end-times//JA";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** ICS の UTC 日時（YYYYMMDDTHHMMSSZ） */
export function toIcsUtc(iso: string): string | null {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

/** ICS は1行75オクテット目安。UTF-8 でも切れすぎないよう、大まかに折り返す */
function foldIcsLine(line: string): string {
  const chars = [...line];
  if (chars.length <= 70) return line;
  const out: string[] = [];
  for (let i = 0; i < chars.length; i += 70) {
    const chunk = chars.slice(i, i + 70).join("");
    out.push(i === 0 ? chunk : ` ${chunk}`);
  }
  return out.join("\r\n");
}

export type IcsEvent = {
  uid: string;
  summary: string;
  dtstart: string;
  description: string;
  url?: string;
};

export function listingEndEvent(record: Pick<ArchiveRecord, "id" | "title" | "endTime" | "endTimeLabel" | "sourceUrl">): IcsEvent | null {
  if (!record.endTime) return null;
  const dtstart = toIcsUtc(record.endTime);
  if (!dtstart) return null;
  const title = (record.title || "出品").replace(/\s+/g, " ").trim();
  const summary = `おく 終了: ${title}`;
  const description = [record.endTimeLabel ? `終了目安: ${record.endTimeLabel}` : "", record.sourceUrl || ""]
    .filter(Boolean)
    .join("\n");
  return {
    uid: `oku-end-${record.id}@oku`,
    summary,
    dtstart,
    description,
    url: record.sourceUrl || undefined,
  };
}

export function buildIcsCalendar(events: IcsEvent[], name = "おく 終了時刻"): string {
  const stamp = toIcsUtc(new Date().toISOString()) || "19700101T000000Z";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${PRODID}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(name)}`,
  ];
  for (const ev of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${ev.dtstart}`,
      `SUMMARY:${escapeIcsText(ev.summary)}`,
      `DESCRIPTION:${escapeIcsText(ev.description)}`,
    );
    if (ev.url) lines.push(`URL:${ev.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

export function listingsToIcs(records: ReadonlyArray<Pick<ArchiveRecord, "id" | "title" | "endTime" | "endTimeLabel" | "sourceUrl" | "availability">>): string | null {
  const events = records
    .filter((record) => record.availability !== "ended")
    .map((record) => listingEndEvent(record))
    .filter((ev): ev is IcsEvent => ev != null);
  if (events.length === 0) return null;
  return buildIcsCalendar(events);
}
