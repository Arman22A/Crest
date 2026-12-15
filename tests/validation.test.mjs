import assert from "node:assert/strict";
import test from "node:test";
import {
  HttpError,
  LIMITS,
  readJsonRequest,
  requireCompatibleWriter,
  validateProgressPayload,
  validatePushSubscription,
  validateReminderDays,
  validateTimezone,
  validateUserAction
} from "../supabase/functions/_shared/validation.ts";

test("cached V1 builds may write V1 progress but not overwrite upgraded progress", () => {
  const fromV1 = validateUserAction({ action: "push", baseRevision: 1, payload: { schemaVersion: 34 } });
  assert.equal(fromV1.clientGeneration, 1);
  assert.doesNotThrow(() => requireCompatibleWriter({ schemaVersion: 34 }, fromV1.clientGeneration));
  assert.throws(() => requireCompatibleWriter({ schemaVersion: 35 }, fromV1.clientGeneration),
    (error) => error instanceof HttpError && error.status === 409 && error.code === "CLIENT_UPDATE_REQUIRED");
  const fromV2 = validateUserAction({ action: "push", baseRevision: 1, payload: { schemaVersion: 35 }, clientGeneration: 2 });
  assert.doesNotThrow(() => requireCompatibleWriter(fromV2.payload, fromV2.clientGeneration));
});

test("cannot push overlapping active rest even if both periods were valid independently", () => {
  const a = { id: "a", start: "2026-12-30", end: "2027-01-01" };
  const b = { id: "b", start: "2027-01-01", end: "2027-01-02" };
  const payload = (restV2) => ({ restV2 });
  assert.throws(() => validateUserAction({ action: "push", baseRevision: 3, payload: payload({ a, b }) }),
    (error) => error instanceof HttpError && error.code === "REST_OVERLAP");
  assert.doesNotThrow(() => validateProgressPayload(payload({ a: { ...a, cancelled: true }, b })));
  assert.doesNotThrow(() => validateProgressPayload(payload({ a, b: { ...b, start: "2027-01-02" } })));
});

test("streamed requests stop at the byte limit without a content-length header", async () => {
  const chunk = new Uint8Array(700_000).fill(97);
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(chunk);
      controller.enqueue(chunk);
      controller.close();
    }
  });
  const request = new Request("https://example.test", {
    method: "POST",
    body,
    duplex: "half"
  });
  await assert.rejects(
    readJsonRequest(request, 1_000_000),
    (error) => error instanceof HttpError && error.status === 413 && error.code === "REQUEST_TOO_LARGE"
  );
});

const payload = () => ({
  schemaVersion: 34,
  theme: "light",
  activeWorkspace: "planning",
  calendars: [{ id: "tasks", name: "Tasks", icon: "list", color: "#286fb4", description: "Work", system: true }],
  taskTypes: [{ id: "work", name: "Work", color: "#286fb4", system: true }],
  calendarData: {
    tasks: {
      dayPlans: {
        "2026-08-26": {
          focus: "Ship safely",
          tasks: [{ id: "task-1", title: "Test", meta: "Local", type: "work" }],
          updatedAt: "2026-08-26T10:00:00.000Z"
        }
      },
      entries: {
        "2026-08-26": { tasks: { "task-1": true }, energy: 7, notes: "Done", updatedAt: "2026-08-26T11:00:00.000Z" }
      },
      updatedAt: "2026-08-26T11:00:00.000Z"
    }
  },
  dayPlans: {},
  goals: [],
  contentStudio: { name: "Content", items: [], templates: [], platforms: ["Reels"], pillars: ["Design"], updatedAt: "2026-08-26T11:00:00.000Z" }
});

test("accepts a bounded Crest payload", () => {
  assert.equal(validateProgressPayload(payload()).schemaVersion, 34);
});

test("validates the new fields alongside historical calendar data", () => {
  const value = payload();
  const updatedAt = "2026-08-26T11:00:00.000Z";
  value.theme = "system";
  value.accent = "gold";
  value.haptics = false;
  value.habitsV2 = { cold: { id: "cold", name: "Cold shower", updatedAt, versions: [
    { from: "2026-08-26", frequency: "daily", days: [], every: 1, unit: "fact", amount: 1, mode: "auto" }
  ] } };
  value.habitMarksV2 = { "cold:2026-08-26": { habitId: "cold", date: "2026-08-26", value: 1, updatedAt } };
  value.restV2 = { break: { id: "break", start: "2026-08-27", end: "2026-08-29", updatedAt } };
  const task = value.calendarData.tasks.dayPlans["2026-08-26"].tasks[0];
  Object.assign(task, { startTime: "23:30", endTime: "08:00", challenge: true, habitId: "cold", createdAt: updatedAt });
  assert.deepEqual(validateProgressPayload(value), value);
  assert.throws(() => validateProgressPayload({ ...value, habitMarksV2: { wrong: value.habitMarksV2["cold:2026-08-26"] } }), HttpError);
  task.startTime = "";
  assert.throws(() => validateProgressPayload(value), HttpError);
});
test("rejects an unknown action", () => {
  assert.throws(() => validateUserAction({ action: "dispatch" }), (error) => error instanceof HttpError && error.code === "UNKNOWN_ACTION");
});

test("rejects payloads over the measured safety limit", () => {
  const value = payload();
  value.profilePhoto = `data:image/png;base64,${"A".repeat(LIMITS.payloadBytes)}`;
  assert.throws(() => validateProgressPayload(value), (error) => error instanceof HttpError && error.status === 413);
});

test("rejects invalid and accepts known timezones", () => {
  assert.equal(validateTimezone("Europe/Moscow"), "Europe/Moscow");
  assert.throws(() => validateTimezone("Mars/Olympus"), HttpError);
});

test("requires HTTPS and both Web Push keys", () => {
  assert.throws(() => validatePushSubscription({ endpoint: "http://push.test", keys: { p256dh: "A".repeat(40), auth: "B".repeat(16) } }), HttpError);
  assert.equal(
    validatePushSubscription({ endpoint: "https://push.test/sub", expirationTime: null, keys: { p256dh: "A".repeat(40), auth: "B".repeat(16) } }).endpoint,
    "https://push.test/sub"
  );
});

test("limits reminder-day count", () => {
  const days = {};
  for (let day = 1; day <= LIMITS.reminderDays + 1; day += 1) {
    days[`2026-09-${String(day).padStart(2, "0")}`] = { total: 0, incomplete: [] };
  }
  assert.throws(() => validateReminderDays(days), HttpError);
});

test("limits reminder-day bytes before database storage", () => {
  const days = {};
  for (let day = 1; day <= 20; day += 1) {
    const key = `2026-09-${String(day).padStart(2, "0")}`;
    days[key] = {
      total: 100,
      incomplete: Array.from({ length: 100 }, (_, index) => ({
        id: `task-${day}-${index}-${"x".repeat(220)}`,
        title: "y".repeat(160)
      }))
    };
  }
  assert.throws(
    () => validateReminderDays(days),
    (error) => error instanceof HttpError && error.status === 413 && error.code === "REMINDER_DAYS_TOO_LARGE"
  );
});
