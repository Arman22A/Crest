import assert from "node:assert/strict";
import test from "node:test";
import { executeAgentAction, parseAgentRequest } from "../supabase/functions/_shared/agent-operations.ts";

const now = "2026-12-06T09:00:00.000Z";
const from = "2026-12-06";
const to = "2026-12-05";
const fixture = () => ({
  schemaVersion: 34,
  profileName: "Private",
  calendarData: {
    tasks: {
      dayPlans: { [from]: { focus: "Keep", tasks: [{ id: "original", title: "Work", type: "work", meta: "Test" }], updatedAt: now } },
      entries: { [from]: { tasks: { original: true }, energy: 5, notes: "Private", updatedAt: now } },
      updatedAt: now
    }
  }
});

test("agent request rejects configuration and invalid dates or identifiers", () => {
  for (const body of [
    { action: "device.revoke", args: {} },
    { action: "schedule.read", args: { start: "2026-02-31", end: from } },
    { action: "task.edit", args: { date: from, id: "original", profileName: "Other" } },
    { action: "task.create", args: { date: from, title: "New", calendar: "__proto__" } }
  ]) assert.throws(() => parseAgentRequest(body));
});

test("agent reads only selected schedule columns", () => {
  const { action, args } = parseAgentRequest({ action: "schedule.read", args: { start: from, end: from } });
  const { result } = executeAgentAction(fixture(), action, args, now);
  assert.equal(result.tasks[0].done, true);
  assert.doesNotMatch(JSON.stringify(result), /Private|profileName|notes|focus/);
});

test("agent move preserves task identity and leaves the original payload untouched", () => {
  const before = fixture();
  before.calendarData.tasks.dayPlans[from].tasks[0].createdAt = "2026-11-01T10:00:00Z";
  before.restV2 = { rest: { id: "rest", start: to, end: to, updatedAt: "2026-12-01T10:00:00Z" } };
  const { action, args } = parseAgentRequest({ action: "task.move", args: { date: from, id: "original", to } });
  const { payload } = executeAgentAction(before, action, args, now);
  const store = payload.calendarData.tasks;
  assert.equal(before.calendarData.tasks.dayPlans[from].tasks.length, 1);
  assert.equal(store.dayPlans[from].tasks.length, 0);
  assert.equal(store.dayPlans[to].tasks[0].id, "original");
  assert.equal(store.dayPlans[to].tasks[0].createdAt, "2026-11-01T10:00:00Z");
  assert.equal(store.dayPlans[to].tasks[0].scheduledAt, now);
  assert.equal(executeAgentAction(payload, "schedule.read", { start: to, end: to }, now).result.total, 1);
  assert.equal(store.entries[to].tasks.original, true);
  assert.equal(store.entries[from].notes, "Private");
});

test("agent cannot bypass the interactive review of a linked habit measurement", () => {
  const data = fixture();
  data.calendarData.tasks.dayPlans[from].tasks[0].habitId = "language";
  data.habitMarksV2 = { [`language:${to}`]: { habitId: "language", date: to, value: 45, updatedAt: now } };
  assert.throws(() => executeAgentAction(data, "task.move", { date: from, id: "original", to }, now),
    (error) => error.code === "CONFLICT");
  assert.equal(data.habitMarksV2[`language:${to}`].value, 45);
  assert.equal(data.calendarData.tasks.dayPlans[from].tasks[0].id, "original");
});

test("agent and analytics share recurring habits and the five calculation areas", () => {
  const data = fixture();
  data.habitsV2 = { cold: { id: "cold", name: "Cold shower", versions: [
    { from, frequency: "daily", days: [], every: 1, unit: "fact", amount: 1, mode: "auto" }
  ] } };
  const read = executeAgentAction(data, "schedule.read", { start: from, end: from }, now);
  const habit = read.result.tasks.find(({ id }) => id === `habit:cold:${from}`);
  assert.equal(habit.done, false);
  const { payload } = executeAgentAction(data, "task.complete", { date: from, id: habit.id, done: true }, now);
  const { result } = executeAgentAction(payload, "analytics.read", { start: from, end: from }, now);
  assert.equal(result.completed, 2);
  assert.deepEqual(result.habits, [{ name: "Cold shower", actual: 1, target: 1, score: 100 }]);
  assert.equal(result.kpi, 100);
  assert.equal(result.restDays, 0);
  assert.equal(result.time[0].minutes, 1440);
});

test("agent completion of one quantitative task leaves the actual result and other tasks alone", () => {
  const data = fixture();
  const plan = data.calendarData.tasks.dayPlans[from];
  plan.tasks[0].habitId = "read";
  plan.tasks.push({ ...plan.tasks[0], id: "second" });
  data.calendarData.tasks.entries[from].tasks.second = true;
  data.habitsV2 = { read: { id: "read", name: "Reading", versions: [
    { from, frequency: "daily", days: [], every: 1, unit: "minutes", amount: 20, mode: "manual" }
  ] } };
  data.habitMarksV2 = { [`read:${from}`]: { habitId: "read", date: from, value: 45, updatedAt: now } };
  const { payload } = executeAgentAction(data, "task.complete", { date: from, id: "original", done: false }, now);
  assert.deepEqual(payload.habitMarksV2, data.habitMarksV2);
  const { result } = executeAgentAction(payload, "schedule.read", { start: from, end: from }, now);
  assert.deepEqual(result.tasks.map(({ done }) => done), [false, true]);
  assert.throws(() => executeAgentAction(payload, "habit.manage", { id: "read", date: "2026-12-07", value: 49 }, now));
});

test("analytics API identifies the active KPI method and uses the account date for completed time", () => {
  const data = fixture();
  data.reminderTimezone = "Europe/Moscow";
  Object.assign(data.calendarData.tasks.dayPlans[from].tasks[0], { startTime: "08:00", endTime: "09:00" });
  const args = { start: to, end: from };
  const read = (at) => executeAgentAction(data, "analytics.read", args, at).result;
  const before = read("2026-12-05T20:59:59Z");
  assert.equal(before.kpiMethodVersion, "crest-kpi-v2");
  assert.equal(before.kpi, null);
  assert.deepEqual(before.time, [{ type: null, minutes: 2880 }]);
  const after = read("2026-12-05T21:00:00Z");
  assert.equal(after.kpi, 100);
  assert.deepEqual(after.time, [{ type: "work", minutes: 60 }, { type: null, minutes: 2820 }]);
  assert.equal(data.calendarData.tasks.entries[from].tasks.original, true);
});
