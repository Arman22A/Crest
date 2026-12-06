import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { validateProgressPayload } from "../supabase/functions/_shared/validation.ts";
import "../progress-sync.js";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const slice = (from, to) => source.slice(source.indexOf(`  function ${from}(`), source.indexOf(`  function ${to}(`));
const asyncStart = source.indexOf("  async function pushCloudState(");
const checkpoint = "2026-07-14T09:00:00Z";
const date = "2026-07-14";
const userKey = "crest-user-test";
const task = (id, patch = {}) => ({ id, title: id, type: "work", meta: "notes", ...patch });

function harness(disk, rpc, { preview = false } = {}) {
  const state = JSON.parse(disk.get(userKey) || "{}");
  let busy, status;
  const noop = () => {};
  const context = {
    state, storageKey: userKey, bootstrapUserId: "test", localPreview: preview,
    progressSync: globalThis.CrestProgressSync, structuredClone, calendarBlue: "#286fb4",
    today: new Date(date + "T12:00:00Z"), selectedKey: date, organizerPage: "calendar", activeModal: null,
    isCloudBusy: false, isApplyingCloud: false, cloudSaveTimer: null, cloudPullTimer: null, notesCloudSaveTimer: null,
    plannedDays: [{ key: date, tasks: [task("starter")], focus: "starter", date: new Date(date + "T12:00:00Z") }],
    localStorage: { setItem: (key, value) => disk.set(key, value), getItem: (key) => disk.get(key) },
    getSyncSettings: () => ({ userId: "test" }), cloudRequest: rpc, buildReminderDays: () => ({}),
    setSyncBusy: (value) => { busy = value; }, setSyncStatus: (value) => { status = value; },
    setTimeout: () => 1, setInterval: () => 1, clearTimeout: noop, clearInterval: noop,
    captureActiveNotesDraft: noop, isNotesInputActive: () => false, currentDayDate: () => new Date(date + "T12:00:00Z"),
    defaultCalendars: () => ["tasks", "habits", "sport"].map((id) => ({ id, name: id, icon: "calendar", color: "#286fb4", system: true })),
    calendarIconNames: () => ["calendar"], calendars: () => state.calendars,
    calendarById: (id) => state.calendars.find((item) => item.id === id) || state.calendars[0],
    validCalendarColor: (value) => /^#[0-9a-f]{6}$/i.test(value), validTime: (value) => /^\d\d:\d\d$/.test(value),
    detectedTimezone: () => "Europe/Moscow", validOrganizerRange: (start, end) => start <= end,
    closeProfileModal: noop, showOrganizerPage: noop, clearLegacyCloudPassword: noop, window: { confirm: () => true },
    ...Object.fromEntries(["renderCalendarNavigation", "renderCalendar", "renderStats", "renderGoals",
      "renderCalendarSettings", "renderTaskTypeSettings", "renderProfilePhoto", "renderAccount",
      "renderReminderSettings", "applyTheme", "applyAccent"].map((key) => [key, noop]))
  };
  const api = vm.runInNewContext([
    slice("calendarStore", "effectiveDay"), slice("cloneTasks", "taskTypes"),
    slice("isDateKey", "validTime"),
    slice("organizerBackupPayload", "openOrganizerBackups"),
    source.slice(source.indexOf("  async function restoreOrganizerBackup("), source.indexOf("  function exportOrganizerCsv(")),
    source.slice(asyncStart, source.indexOf("  async function cloudRequest(")),
    slice("saveState", "formatDate"),
    "({ migrateState, pushCloudState, pullCloudState, saveState, restoreOrganizerBackup, organizerBackupPayload, exportProgressState })"
  ].join("\n"), context);
  api.migrateState();
  return { ...api, state, status: () => status, busy: () => busy };
}

function rpcServer(payload, beforeCommit) {
  let envelope = { exists: true, payload, revision: 1, updatedAt: checkpoint };
  return async (action, _, body) => {
    if (action === "pull") return structuredClone(envelope);
    await beforeCommit?.(body);
    if (body.baseRevision !== envelope.revision) {
      throw Object.assign(new Error("conflict"), { code: "REVISION_CONFLICT", details: structuredClone(envelope) });
    }
    envelope = { exists: true, payload: structuredClone(body.payload), revision: envelope.revision + 1, updatedAt: checkpoint };
    return structuredClone(envelope);
  };
}

function v1() {
  return {
    localUpdatedAt: checkpoint, profileName: "Synthetic profile", profilePhoto: "data:image/png;base64,AAAA",
    dayPlans: { [date]: { tasks: [task("work"), task("habit", { type: "habit", habitId: "habit-1" })], focus: "legacy" } },
    [date]: { tasks: { work: true, habit: true }, energy: 7, notes: "legacy notes" },
    calendars: [{ id: "english", name: "Synthetic English", icon: "calendar" }],
    habitsV2: { "habit-1": { id: "habit-1", name: "Synthetic habit", versions: [
      { from: date, days: [], every: 1, amount: 1, frequency: "daily", unit: "fact", mode: "manual" }
    ] } },
    habitMarksV2: { ["habit-1:" + date]: { habitId: "habit-1", date, value: 1 } },
    restV2: { rest: { id: "rest", start: date, end: date } },
    contentStudio: { name: "Archive", items: [], templates: [], platforms: [], pillars: [] }
  };
}

test("V1 migration, JSON export, restore and re-migration preserve historical data without starter tasks", async () => {
  const legacy = v1();
  const disk = new Map([[userKey, JSON.stringify(legacy)]]);
  const app = harness(disk, null, { preview: true });
  const exported = JSON.parse(JSON.stringify({ format: "crest-progress-v2", payload: app.organizerBackupPayload() }));
  const { payload } = exported;
  assert.equal(payload.useStarterTemplate, false);
  assert.deepEqual(Object.keys(payload.calendarData.tasks.dayPlans), [date]);
  assert.deepEqual(payload.calendarData.tasks.dayPlans[date].tasks, [task("work")]);
  assert.equal(payload.calendarData.habits.dayPlans[date].tasks[0].habitId, "habit-1");
  assert.equal(payload.calendarData.habits.entries[date].tasks.habit, true);
  assert.equal(payload.calendarData.tasks.entries[date].notes, "legacy notes");
  assert.equal(payload.calendarData.tasks.entries[date].energy, 7);
  assert.equal(payload.profilePhoto, legacy.profilePhoto);
  assert.ok(payload.calendars.some(({ id }) => id === "english"));
  for (const key of ["habitsV2", "habitMarksV2", "restV2", "contentStudio"]) assert.deepEqual(payload[key], legacy[key]);
  assert.doesNotThrow(() => validateProgressPayload(payload));
  assert.equal(await app.restoreOrganizerBackup(payload), true);
  const restarted = harness(disk, null, { preview: true });
  const restored = JSON.parse(JSON.stringify(restarted.organizerBackupPayload()));
  delete restored.localUpdatedAt;
  delete payload.localUpdatedAt;
  assert.deepEqual(restored, payload);
});

test("offline edit survives closing and reopening and reaches another device after revision conflict", async () => {
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const diskA = new Map(), diskB = new Map();
  const server = rpcServer(normalized);
  let online = true;
  const network = (...args) => online ? server(...args) : Promise.reject(new Error("Offline"));
  let a = harness(diskA, network), b = harness(diskB, server);
  await a.pullCloudState(); await b.pullCloudState();
  online = false;
  a.state.calendarData.tasks.dayPlans[date].tasks.push(task("offline-A"));
  a.saveState();
  assert.equal(await a.pushCloudState({ auto: true }), false);
  a = harness(diskA, network);
  assert.equal(a.state.localSync.pending, true);
  assert.ok(a.state.calendarData.tasks.dayPlans[date].tasks.some(({ id }) => id === "offline-A"));
  b.state.calendarData.tasks.dayPlans[date].tasks.push(task("online-B"));
  b.saveState(); assert.equal(await b.pushCloudState(), true);
  online = true;
  assert.equal(await a.pullCloudState({ auto: true }), true);
  assert.equal(a.state.localSync.pending, false);
  assert.equal(JSON.parse(diskA.get(userKey)).localSync.pending, false);
  assert.equal("localSync" in a.exportProgressState(), false);
  const saved = await server("pull");
  assert.equal(saved.revision, 3);
  assert.ok(saved.payload.calendarData.tasks.dayPlans[date].tasks.some(({ id }) => id === "offline-A"));
  assert.equal(await b.pullCloudState(), true);
  const ids = Array.from(b.state.calendarData.tasks.dayPlans[date].tasks, ({ id }) => id).sort();
  assert.deepEqual(ids, ["offline-A", "online-B", "work"]);
});

test("an edit made before the first request reports success remains pending for a second acknowledgement", async () => {
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  let a;
  let once = true;
  const server = rpcServer(normalized, () => {
    if (!once) return;
    once = false;
    a.state.calendarData.tasks.dayPlans[date].tasks.push(task("during-request"));
    a.saveState();
  });
  a = harness(new Map(), server);
  await a.pullCloudState();
  a.state.calendarData.tasks.dayPlans[date].tasks.push(task("before-request"));
  a.saveState();
  assert.equal(await a.pushCloudState(), false);
  assert.equal(a.state.localSync.pending, true);
  assert.equal(await a.pushCloudState(), true);
  assert.equal(a.state.localSync.pending, false);
  assert.ok((await server("pull")).payload.calendarData.tasks.dayPlans[date].tasks.some(({ id }) => id === "during-request"));
});

test("lost acknowledgement is reconciled after restart without resurrecting a later local deletion", async () => {
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const server = rpcServer(normalized);
  const disk = new Map();
  let loseReply = true;
  const network = async (...args) => {
    const result = await server(...args);
    if (args[0] === "push" && loseReply) {
      loseReply = false;
      throw new Error("Response lost after commit");
    }
    return result;
  };
  let a = harness(disk, network);
  await a.pullCloudState();
  a.state.calendarData.tasks.dayPlans[date].tasks.push(task("temporary"));
  a.saveState();
  assert.equal(await a.pushCloudState(), false);
  assert.ok((await server("pull")).payload.calendarData.tasks.dayPlans[date].tasks.some(({ id }) => id === "temporary"));
  a = harness(disk, network);
  a.state.calendarData.tasks.dayPlans[date].tasks.pop();
  a.saveState();
  assert.equal(await a.pullCloudState(), true);
  assert.deepEqual((await server("pull")).payload.calendarData.tasks.dayPlans[date].tasks.map(({ id }) => id), ["work"]);
  assert.equal(a.state.localSync.pending, false);
});
