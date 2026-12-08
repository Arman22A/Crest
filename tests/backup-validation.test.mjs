import assert from "node:assert/strict";
import test from "node:test";
import { LIMITS, validateProgressPayload, validateUserAction } from "../supabase/functions/_shared/validation.ts";
import "../supabase/functions/_shared/progress-validation.browser.js";

const browser = globalThis.CrestProgressValidation;
export function history(count) {
  const dayPlans = {}, entries = {};
  const timestamp = "2026-01-01T10:00:00.000Z";
  for (let n = 0; n < count; n++) {
    const key = new Date(Date.UTC(2020, 0, Math.floor(n / 8) + 1)).toISOString().slice(0, 10);
    const plan = dayPlans[key] ??= { tasks: [], updatedAt: timestamp, focus: "Учёба / Work" };
    const entry = entries[key] ??= { tasks: {}, energy: 7, notes: "Короткая заметка", updatedAt: timestamp };
    const id = "qa-" + n;
    plan.tasks.push({ id, title: "Задача / Task " + n, type: "work", meta: "Учебная запись / Project notes",
      startTime: "23:30", endTime: "00:30", challenge: n % 3 === 0, createdAt: timestamp, updatedAt: timestamp });
    entry.tasks[id] = n % 2 === 0;
  }
  return { schemaVersion: 34, uiLanguage: "en", theme: "dark", accent: "gold", useStarterTemplate: false,
    calendars: [{ id: "tasks", name: "Дела", icon: "list", color: "#286fb4" }], calendarData: { tasks: { dayPlans, entries } } };
}
const nodes = value => value && typeof value === "object"
  ? 1 + Object.values(value).reduce((sum, item) => sum + nodes(item), 0) : 1;
const operationId = "11111111-1111-4111-8111-111111111111";

for (const count of [4000, 6000, 10000]) test(`measured ${count}-task history fits shared browser and atomic Edge limits`, t => {
  const data = history(count);
  const json = JSON.stringify(data);
  const bytes = Buffer.byteLength(json);
  const records = Object.keys(data.calendarData.tasks.dayPlans).length * 2;
  const action = { action: "restore", operationId, baseRevision: 1, payload: JSON.parse(json) };
  t.diagnostic(JSON.stringify({ count, bytes, nodes: nodes(data), records }));
  assert.ok(bytes <= LIMITS.payloadBytes && nodes(data) <= LIMITS.jsonNodes && records <= LIMITS.dayRecords);
  assert.deepEqual(browser.validateProgressPayload(action.payload), validateUserAction(action).payload);
});

test("strict parity for invalid time, dates, types, legacy dates, pollution and excess data", () => {
  const inputs = [
    { calendarData: { tasks: { dayPlans: { "2026-02-31": { tasks: [] } } } } },
    { dayPlans: { "2026-01-01": { tasks: [{ id: "a", title: "QA", type: "work", startTime: "99:60" }] } } },
    { dayPlans: { "2026-01-01": { tasks: [{ title: "QA", type: "work" }] } } },
    { restV2: { a: { id: "a", start: "2026-12-01", end: "2026-11-30" } } },
    { calendars: "tasks" }, { secretUnknown: true },
    JSON.parse('{"lockedDays":{"2026-01-01":{"__proto__":{"unsafe":true}}}}'),
    { profilePhoto: "A".repeat(LIMITS.payloadBytes) }, history(10001)
  ];
  for (const data of inputs) for (const validate of [validateProgressPayload, browser.validateProgressPayload]) {
    assert.throws(() => validate(data));
  }
  const legacy = { lockedDays: { "2026-02-28": { lockedAt: "2026-01-01T10:00:00.000Z",
    tasks: [], entry: { tasks: {}, energy: 5 } } } };
  assert.deepEqual(browser.validateProgressPayload(legacy), validateProgressPayload(legacy));
});
