import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const slice = (from, to) => source.slice(source.indexOf(`  function ${from}(`), source.indexOf(`  function ${to}(`));
const code = slice("readCalendarView", "setCalendarScale") + slice("formatKey", "formatDate") + slice("isDateKey", "validTime");

function fixture(storage = new Map(), calendarViewKey = "crest-user-a:calendar-view-v2") {
  const context = {
    today: new Date(2026, 11, 7), calendarScales: ["day", "week", "month", "quarter", "year", "years"],
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    calendarViewKey, selectedKey: "2026-12-06", calendarAnchor: new Date(2027, 0, 1),
    calendarScale: "week", dateSelection: null
  };
  const api = vm.runInNewContext(code + "({ readCalendarView, persistCalendarView, formatKey })", context);
  return { context, storage, api };
}

test("view restores selected date, independently browsed period and scale, only for this account/device", () => {
  const { storage, api } = fixture();
  assert.equal(api.readCalendarView().selected, "2026-12-07");
  api.persistCalendarView();
  const view = fixture(storage).api.readCalendarView();
  assert.equal(view.selected, "2026-12-06");
  assert.equal(api.formatKey(view.anchor), "2027-01-01");
  assert.equal(view.scale, "week");
  assert.equal(fixture(storage, "crest-user-b:calendar-view-v2").api.readCalendarView().selected, "2026-12-07");
  assert.equal(fixture().api.readCalendarView().scale, "month");
  assert.equal(storage.size, 1);
});

test("temporary date selection does not persist, and malformed stored dates fall back to today", () => {
  const { storage, api, context } = fixture();
  context.dateSelection = { mode: "range" };
  api.persistCalendarView();
  assert.equal(storage.size, 0);
  storage.set(context.calendarViewKey, '{"selected":"2026-02-31","scale":"year"}');
  assert.equal(api.readCalendarView().selected, "2026-12-07");
  storage.set(context.calendarViewKey, '{"selected":"2026-02-28","anchor":"2026-02-31","scale":"unknown"}');
  const view = api.readCalendarView();
  assert.equal(api.formatKey(view.anchor), "2026-02-28");
  assert.equal(view.scale, "month");
});
