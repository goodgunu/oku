import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIcsCalendar, listingEndEvent, listingsToIcs, toIcsUtc } from "../lib/end-calendar";

test("toIcsUtc and listingEndEvent build a one-event calendar for an auction end time", () => {
  assert.equal(toIcsUtc("2026-12-07T13:00:00+09:00"), "20261207T040000Z");
  const ev = listingEndEvent({
    id: "u1178",
    title: "ニコン Z6, ボディ",
    endTime: "2026-12-07T13:00:00+09:00",
    endTimeLabel: "12/7 13:00",
    sourceUrl: "https://auctions.yahoo.co.jp/jp/auction/u1178",
  });
  assert.ok(ev);
  assert.equal(ev!.dtstart, "20261207T040000Z");
  assert.ok(ev!.summary.includes("ニコン Z6"));
  const ics = buildIcsCalendar([ev!]);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("DTSTART:20261207T040000Z"));
  assert.ok(ics.includes("SUMMARY:おく 終了: ニコン Z6\\, ボディ"));
  assert.ok(ics.includes("END:VCALENDAR"));
  assert.equal(listingEndEvent({ id: "x", title: "t", endTime: "", endTimeLabel: "", sourceUrl: "" }), null);
});

test("listingsToIcs skips ended listings and returns null when nothing is upcoming", () => {
  const ics = listingsToIcs([
    { id: "live", title: "出品中", endTime: "2026-12-08T12:00:00+09:00", endTimeLabel: "12/8 12:00", sourceUrl: "https://example.com/a", availability: "live" },
    { id: "done", title: "終了済み", endTime: "2026-12-01T12:00:00+09:00", endTimeLabel: "12/1 12:00", sourceUrl: "https://example.com/b", availability: "ended" },
  ]);
  assert.ok(ics);
  assert.ok(ics.includes("出品中"));
  assert.equal(ics.includes("終了済み"), false);
  assert.equal(listingsToIcs([{ id: "done", title: "終了済み", endTime: "2026-12-01T12:00:00+09:00", endTimeLabel: "", sourceUrl: "", availability: "ended" }]), null);
});
