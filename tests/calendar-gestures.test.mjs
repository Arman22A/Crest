import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const gestures = source.slice(source.indexOf("  function calendarEventIsTouch("), source.indexOf("  function openDay("));
const tapSource = source.slice(source.indexOf('      button.addEventListener("click", (event) => {\n        if (event.detail'),
  source.indexOf('      calendarGrid.appendChild(button);', source.indexOf('      button.addEventListener("click", (event) => {\n        if (event.detail')));

function fixture() {
  const events = [], listeners = {}, timers = new Map();
  const button = { dataset: { date: "2026-12-06" }, isConnected: true, addEventListener: (name, fn) => { listeners[name] = fn; } };
  const context = {
    button, day: { key: button.dataset.date }, dateSelection: null, calendarTouchStart: null, calendarTouchClickBlockedUntil: 0,
    performance: { now: () => 1000 }, setTimeout(fn) { const id = Symbol(); timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); }, dateActions: { hidePopover() {} },
    calendarGrid: { querySelector: () => ({ focus() {} }) },
    pickCalendarDate: (key) => events.push(["range", key]),
    openDay: (key) => events.push(["day", key]), openDateActions: (key) => events.push(["menu", key]),
    calendarScale: "month", calendarScales: ["week", "month", "quarter"],
    setCalendarScale: (s) => events.push(["scale", s]), changeCalendarPeriod: (n) => events.push(["swipe", n])
  };
  const api = vm.runInNewContext(`${gestures}\n${tapSource}\n({ handleCalendarTouchStart, handleCalendarTouchMove,
    handleCalendarTouchEnd, cancelCalendarPress });`, context);
  const touch = (x, y) => ({ clientX: x, clientY: y });
  const event = (points = [[10, 10]], end = false) => {
    const data = points.map(([x, y]) => touch(x, y));
    return { target: { closest: () => button }, touches: end ? [] : data, changedTouches: data,
      cancelable: true, preventDefault() { this.prevented = true; } };
  };
  const tick = () => [...timers.values()].forEach((fn) => fn());
  return { api, context, events, listeners, event, tick };
}

test("click selects the day, context click and keyboard open the menu, range selection stays separate", () => {
  const { events, listeners, context } = fixture();
  listeners.click({ detail: 1, pointerType: "mouse" });
  listeners.contextmenu({ pointerType: "mouse", preventDefault() {} });
  listeners.keydown({ key: "F10", shiftKey: true, preventDefault() {} });
  context.dateSelection = { mode: "range" };
  listeners.click({ detail: 1, pointerType: "mouse" });
  listeners.contextmenu({ pointerType: "mouse", preventDefault() {} });
  assert.deepEqual(events.map(([action]) => action), ["day", "menu", "menu", "range"]);
});

test("stationary touch opens exactly one menu and suppresses its trailing click", () => {
  const { api, events, listeners, event, tick } = fixture();
  api.handleCalendarTouchStart(event());
  api.handleCalendarTouchMove(event([[14, 14]]));
  listeners.contextmenu({ pointerType: "touch", preventDefault() {} });
  tick();
  const end = event([[14, 14]], true);
  api.handleCalendarTouchEnd(end);
  listeners.click({ detail: 1, pointerType: "touch" });
  assert.equal(end.prevented, true);
  assert.deepEqual(events.map(([action]) => action), ["menu"]);
  api.handleCalendarTouchStart(event());
  api.handleCalendarTouchEnd(event([[10, 10]], true));
  listeners.click({ detail: 1, pointerType: "touch" });
  assert.deepEqual(events.map(([action]) => action), ["menu", "day"]);
});

test("scroll, horizontal swipe, pinch and touch cancellation do not open a calendar menu", () => {
  const { api, event, tick, events, context, listeners } = fixture();
  api.handleCalendarTouchStart(event());
  api.handleCalendarTouchMove(event([[11, 34]]));
  tick();
  api.handleCalendarTouchEnd(event([[11, 34]], true));
  listeners.click({ detail: 1, pointerType: "touch" });
  api.handleCalendarTouchStart(event());
  api.handleCalendarTouchMove(event([[72, 12]]));
  tick();
  api.handleCalendarTouchEnd(event([[72, 12]], true));
  api.handleCalendarTouchStart(event());
  api.handleCalendarTouchStart(event([[10, 10], [50, 10]]));
  api.handleCalendarTouchMove(event([[10, 10], [75, 10]]));
  tick();
  api.handleCalendarTouchEnd(event([[75, 10]], true));
  api.handleCalendarTouchStart(event());
  api.cancelCalendarPress();
  context.calendarTouchStart = null;
  tick();
  assert.deepEqual(events, [["swipe", -1], ["scale", "week"]]);
});

test("single-date selection, range and today use distinct markers without hiding the progress ring", () => {
  assert.match(css, /\.day-cell\.is-selected \.day-number\s*\{[^}]*border-radius: 50%/);
  assert.match(css, /\.day-cell:is\(\.is-in-range, \.is-range-edge\):not\(\.is-selected\) \.day-number\s*\{\s*border-radius: 4px/);
  assert.match(css, /\.day-cell\.is-selected \.day-progress-ring\s*\{\s*inset: 0/);
  assert.match(css, /\.day-cell\.is-today \.day-number::after\s*\{[^}]*border-radius: 50%/);
  assert.doesNotMatch(css, /\.day-progress-ring\s*\{[^}]*visibility:\s*hidden/);
});

test("date menu leaves browser light-dismiss off while a touch or right-button sequence is in progress", () => {
  assert.match(html, /id="calendarDateActions" popover="manual"/);
  assert.match(source, /dateActions\.contains\(event\.target\)/);
  assert.match(source, /event\.key !== "Escape" \|\| !dateActions\.matches\(":popover-open"\)/);
});
