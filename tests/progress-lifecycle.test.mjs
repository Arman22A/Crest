import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { validateProgressPayload } from "../supabase/functions/_shared/validation.ts";
import "../progress-sync.js";
import "../messages.js";
import "../i18n.js";
import "../supabase/functions/_shared/progress-validation.browser.js";
import "../supabase/functions/_shared/organizer.js";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const slice = (from, to) => source.slice(source.indexOf(`  function ${from}(`), source.indexOf(`  function ${to}(`));
const asyncStart = source.indexOf("  async function pushCloudState(");
const checkpoint = "2026-07-14T09:00:00Z";
const date = "2026-07-14";
const userKey = "crest-user-test";
const task = (id, patch = {}) => ({ id, title: id, type: "work", meta: "notes", ...patch });
const locksPerDisk = new WeakMap();

function sharedLocks(disk) {
  if (!locksPerDisk.has(disk)) {
    const queues = new Map();
    locksPerDisk.set(disk, { request(name, options, action) {
      if (typeof options === "function") [action, options] = [options, {}];
      const current = queues.get(name);
      if (current && options.ifAvailable) return Promise.resolve(action(null));
      const next = (current || Promise.resolve()).then(() => action({ name }));
      const tail = next.catch(() => {});
      queues.set(name, tail);
      return next.finally(() => { if (queues.get(name) === tail) queues.delete(name); });
    } });
  }
  return locksPerDisk.get(disk);
}

function harness(disk, rpc, { preview = false } = {}) {
  const sharedProgressText = disk.get(userKey) ?? null;
  const state = JSON.parse(sharedProgressText || "{}");
  let busy, status;
  const noop = () => {};
  const backups = [];
  const context = {
    i18n: globalThis.CrestI18n, t: globalThis.CrestI18n.t, document: { documentElement: {}, querySelectorAll: () => [] },
    state, storageKey: userKey, bootstrapUserId: preview ? null : "test", localPreview: preview,
    navigator: { locks: sharedLocks(disk) }, sharedProgressText, tabSnapshot: structuredClone(state),
    progressSync: globalThis.CrestProgressSync, organizer: globalThis.CrestOrganizer, structuredClone, calendarBlue: "#286fb4",
    today: new Date(date + "T12:00:00Z"), selectedKey: date, organizerPage: "calendar", organizerSearch: { open: false },
    preferenceNotice: null, activeModal: null,
    isCloudBusy: false, isApplyingCloud: false, cloudSaveTimer: null, cloudPullTimer: null,
    appearance: { theme: (value) => value === "knight" ? "dark" : value || "light" },
    plannedDays: [{ key: date, tasks: [task("starter")], focus: "starter", date: new Date(date + "T12:00:00Z") }],
    localStorage: { setItem: (key, value) => disk.set(key, value), getItem: (key) => disk.get(key) ?? null,
      removeItem: key => disk.delete(key) },
    crypto: globalThis.crypto,
    getSyncSettings: () => ({ userId: "test" }), cloudRequest: rpc, buildReminderDays: () => ({}),
    setSyncBusy: (value) => { busy = value; }, setSyncStatus: (value) => { status = value; },
    setTimeout: () => 1, setInterval: () => 1, clearTimeout: noop, clearInterval: noop,
    currentDayDate: () => new Date(date + "T12:00:00Z"),
    defaultCalendars: () => ["tasks", "habits", "sport"].map((id) => ({ id, name: id, icon: "calendar", color: "#286fb4", system: true })),
    calendarIconNames: () => ["calendar"], calendars: () => state.calendars,
    calendarById: (id) => state.calendars.find((item) => item.id === id) || state.calendars[0],
    validCalendarColor: (value) => /^#[0-9a-f]{6}$/i.test(value), validTime: (value) => /^\d\d:\d\d$/.test(value),
    detectedTimezone: () => "Europe/Moscow", validOrganizerRange: (start, end) => start <= end,
    closeProfileModal: noop, showOrganizerPage: noop, clearLegacyCloudPassword: noop,
    window: { confirm: () => true, CrestProgressValidation: globalThis.CrestProgressValidation,
      CrestBackupStorage: { save: async (_, id, backup) => backups.push({ id, ...backup }) },
      CrestProgressDisk: { write: async (key, value) => (disk.set(key, value), value),
        read: async (_, value) => JSON.parse(value || "{}") } },
    ...Object.fromEntries(["renderCalendarNavigation", "renderCalendar", "renderStats", "renderGoals",
      "renderCalendarSettings", "renderTaskTypeSettings", "renderProfilePhoto", "renderAccount",
      "renderReminderSettings", "applyTheme", "applyAccent"].map((key) => [key, noop]))
  };
  const api = vm.runInNewContext([
    slice("calendarStore", "dayForDate"), slice("cloneTasks", "taskTypes"),
    slice("isDateKey", "validTime"),
    source.slice(source.indexOf("  function organizerBackupPayload("), source.indexOf("  async function restoreOrganizerBackup(")),
    source.slice(source.indexOf("  async function restoreOrganizerBackup("), source.indexOf("  function exportOrganizerCsv(")),
    source.slice(asyncStart, source.indexOf("  async function cloudRequest(")),
    slice("readStoredState", "formatDate"),
    "({ migrateState, pushCloudState, pullCloudState, saveState, restoreOrganizerBackup, reviewRestoreOperation, readRestoreOperation, organizerBackupPayload, organizerBackupEnvelope, exportProgressState, readSharedProgress, resolveSyncConflict, resolveRestSyncConflict, resolveReminderSyncConflict, readOrganizerBackups })"
  ].join("\n"), context);
  api.migrateState({ persist: preview });
  context.tabSnapshot = structuredClone(state);
  return { ...api, state, backups, status: () => status, busy: () => busy };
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
    [date]: { tasks: { work: true, habit: true }, energy: 0, notes: "legacy notes" },
    calendars: [{ id: "english", name: "Synthetic English", icon: "calendar" }],
    habitsV2: { "habit-1": { id: "habit-1", name: "Synthetic habit", versions: [
      { from: date, days: [], every: 1, amount: 1, frequency: "daily", unit: "fact", mode: "manual" }
    ] } },
    habitMarksV2: { ["habit-1:" + date]: { habitId: "habit-1", date, value: 1 } },
    restV2: { rest: { id: "rest", start: date, end: date } },
    contentStudio: { name: "Archive", items: [], templates: [], platforms: [], pillars: [] }
  };
}

for (const outcome of ["committed", "unknown", "not-sent"]) test(`restore acknowledgement lost: ${outcome}`, async () => {
  const old = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const latest = structuredClone(old);
  latest.calendarData.tasks.dayPlans[date].tasks.push(task("current"));
  const disk = new Map([[userKey, JSON.stringify({ ...latest, cloudRevision: 1, localSync: { confirmed: latest } })]]);
  let receipt, requests = [], canCheck = outcome !== "unknown";
  const rpc = async (action, _, body) => {
    requests.push(action);
    if (action === "restore") {
      if (outcome !== "not-sent") receipt = { status: "applied", revision: 3, applied_revision: 2,
        backup_id: 1, updated_at: checkpoint, payload: body.payload };
      throw new Error("Lost response");
    }
    if (!canCheck) throw new Error("Offline");
    if (action === "restore_cancel") return receipt || { status: "cancelled" };
    if (action === "restore_status") return receipt || { status: "unknown" };
    throw new Error("Ordinary sync must stay paused");
  };
  let app = harness(disk, rpc);
  assert.equal(await app.restoreOrganizerBackup(old, "crest-kpi-v2"), outcome === "committed" ? true : "unknown");
  assert.equal(app.backups.length, 1);
  if (outcome !== "committed") {
    const operationId = app.readRestoreOperation();
    assert.ok(operationId);
    app = harness(disk, rpc);
    assert.equal(app.readRestoreOperation(), operationId);
    assert.equal(await app.pullCloudState({ auto: true }), false);
    assert.equal(await app.pushCloudState({ auto: true }), false);
    assert.equal(requests.length, 2);
    canCheck = true;
    assert.equal(await app.reviewRestoreOperation(outcome === "not-sent"), outcome === "not-sent" ? "cancelled" : true);
  }
  assert.equal(app.readRestoreOperation(), null);
  assert.equal(app.state.calendarData.tasks.dayPlans[date].tasks.some(item => item.id === "current"), outcome === "not-sent");
});

test("offline language change survives restart and reaches a second device with schedule intact", async () => {
  const firstDisk = new Map(), secondDisk = new Map();
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const rpc = rpcServer(normalized);
  let online = true;
  const network = (...args) => online ? rpc(...args) : Promise.reject(new Error("Offline"));
  const first = harness(firstDisk, network);
  const second = harness(secondDisk, rpc);
  await first.pullCloudState();
  await second.pullCloudState();
  const original = JSON.parse(JSON.stringify(second.state.calendarData));
  online = false;
  first.state.uiLanguage = "en";
  await first.saveState();
  assert.equal(await first.pushCloudState({ auto: true }), false);
  const reopened = harness(firstDisk, network);
  assert.equal(reopened.state.uiLanguage, "en");
  online = true;
  assert.equal(await reopened.pushCloudState(), true);
  await second.pullCloudState();
  assert.equal(second.state.uiLanguage, "en");
  assert.deepEqual(JSON.parse(JSON.stringify(second.state.calendarData)), original);
});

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
  assert.equal(payload.calendarData.tasks.entries[date].energy, 0);
  assert.equal(Object.hasOwn(payload.calendarData.habits.entries[date], "energy"), false);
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

test("KPI method metadata survives export, restore and reload without changing the source records", async () => {
  const disk = new Map([[userKey, JSON.stringify(v1())]]);
  const app = harness(disk, null, { preview: true });
  const old = JSON.parse(JSON.stringify(app.organizerBackupEnvelope().payload));
  assert.equal(app.organizerBackupEnvelope().kpiMethodVersion, "crest-kpi-v2");
  assert.equal(app.organizerBackupEnvelope().restoredFromKpiMethodVersion, null);
  assert.equal(await app.restoreOrganizerBackup(old, "crest-kpi-v1"), true);
  const restarted = harness(disk, null, { preview: true });
  const next = JSON.parse(JSON.stringify(restarted.organizerBackupEnvelope()));
  assert.equal(next.kpiMethodVersion, "crest-kpi-v2");
  assert.equal(next.restoredFromKpiMethodVersion, "crest-kpi-v1");
  assert.equal("kpiMethodVersion" in next.payload, false);
  assert.deepEqual(next.payload.calendarData, old.calendarData);
  assert.deepEqual(next.payload.habitMarksV2, old.habitMarksV2);
  assert.equal(app.backups[0].kpiMethodVersion, "crest-kpi-v2");
  assert.equal(await restarted.restoreOrganizerBackup(old), true);
  assert.equal(restarted.organizerBackupEnvelope().restoredFromKpiMethodVersion, "unknown");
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
  await a.saveState();
  assert.equal(await a.pushCloudState({ auto: true }), false);
  a = harness(diskA, network);
  assert.equal(a.state.localSync.pending, true);
  assert.ok(a.state.calendarData.tasks.dayPlans[date].tasks.some(({ id }) => id === "offline-A"));
  b.state.calendarData.tasks.dayPlans[date].tasks.push(task("online-B"));
  await b.saveState(); assert.equal(await b.pushCloudState(), true);
  online = true;
  assert.equal(await a.pullCloudState({ auto: true }), true, a.status());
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

test("two devices keep a quantitative observation and separate task check through revision conflict and reload", async () => {
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const store = normalized.calendarData.tasks;
  store.dayPlans[date].tasks.push({ ...task("reading"), habitId: "reading" });
  store.entries[date].tasks.reading = true;
  normalized.habitsV2.reading = { id: "reading", name: "Reading", versions: [
    { from: date, frequency: "daily", days: [], every: 1, unit: "minutes", amount: 20, mode: "manual" }
  ] };
  normalized.habitMarksV2["reading:" + date] = { habitId: "reading", date, value: 20 };
  const diskA = new Map(), diskB = new Map();
  const server = rpcServer(normalized);
  let a = harness(diskA, server);
  const b = harness(diskB, server);
  await a.pullCloudState(); await b.pullCloudState();
  a.state.calendarData.tasks.entries[date].tasks.reading = false;
  await a.saveState();
  b.state.habitMarksV2["reading:" + date].value = 45;
  await b.saveState(); assert.equal(await b.pushCloudState(), true);
  a = harness(diskA, server);
  assert.equal(await a.pullCloudState({ auto: true }), true, a.status());
  assert.equal(await b.pullCloudState(), true);
  for (const device of [a, b]) {
    assert.equal(device.state.habitMarksV2["reading:" + date].value, 45);
    assert.equal(device.state.calendarData.tasks.entries[date].tasks.reading, false);
  }
});

test("overlapping rest from two devices pauses before retry; all resolution choices preserve both originals", async () => {
  const a = { id: "a", start: "2026-12-30", end: "2027-01-01", updatedAt: checkpoint };
  const b = { id: "b", start: "2026-12-31", end: "2027-01-02", updatedAt: checkpoint };
  for (const [choice, expected] of [["local", ["b"]], ["remote", ["a"]], ["baseline", []]]) {
    const seed = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
    seed.restV2 = {};
    const rpc = rpcServer(seed);
    const server = (action, settings, body) => {
      if (action === "push") validateProgressPayload(body.payload);
      return rpc(action, settings, body);
    };
    const first = harness(new Map(), server), disk = new Map(), second = harness(disk, server);
    await first.pullCloudState(); await second.pullCloudState();
    first.state.restV2.a = a;
    second.state.restV2.b = b;
    second.state.calendarData.tasks.entries[date].notes = "Unsynced notes";
    await first.saveState(); await second.saveState();
    assert.equal(await first.pushCloudState(), true);
    assert.equal(await second.pushCloudState(), false);
    assert.match(second.status(), /приостановлена/);
    assert.deepEqual(Object.keys((await server("pull")).payload.restV2), ["a"]);
    const reopened = harness(disk, server);
    assert.deepEqual(reopened.state.restV2.b, b);
    const conflict = reopened.state.localSync.conflict;
    assert.deepEqual(conflict.remote.a, a);
    assert.equal(await reopened.resolveRestSyncConflict(choice, conflict), true);
    const cloud = await server("pull");
    assert.deepEqual(Object.keys(cloud.payload.restV2), expected);
    assert.equal(cloud.payload.calendarData.tasks.entries[date].notes, "Unsynced notes");
    const backup = JSON.parse(JSON.stringify(reopened.readOrganizerBackups()[0]));
    assert.deepEqual(backup.payload.restV2.b, b);
    assert.deepEqual(backup.restConflict.remote.a, a);
    assert.equal(reopened.state.localSync.pending, false);
  }
});

test("concurrent cancel/edit of one rest requires review, but cancel plus separate creation merges", async () => {
  const a = { id: "a", start: "2026-12-30", end: "2027-01-01", updatedAt: checkpoint };
  const b = { id: "b", start: "2027-01-03", end: "2027-01-04", updatedAt: checkpoint };
  const seed = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  seed.restV2 = { a };
  for (const edit of [false, true]) {
    const server = rpcServer(seed);
    const first = harness(new Map(), server), second = harness(new Map(), server);
    await first.pullCloudState(); await second.pullCloudState();
    first.state.restV2.a.cancelled = true;
    if (edit) second.state.restV2.a.end = "2027-01-02";
    else second.state.restV2.b = b;
    await first.saveState(); await second.saveState();
    assert.equal(await first.pushCloudState(), true);
    assert.equal(await second.pushCloudState(), !edit);
    const cloud = await server("pull");
    assert.equal(cloud.payload.restV2.a.cancelled, true);
    if (edit) assert.equal(second.state.localSync.conflict.kind, "rest");
    else assert.deepEqual(cloud.payload.restV2.b, b);
  }
});

test("offline reminder changes survive reopen and resolve against the latest revision without losing tasks", async () => {
  for (const choice of ["local", "remote"]) {
    const seed = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
    const server = rpcServer(seed);
    let offline = false;
    const rpc = (action, settings, body) => {
      if (offline) throw Error("offline");
      if (action === "push") validateProgressPayload(body.payload);
      return server(action, settings, body);
    };
    const left = harness(new Map(), server), disk = new Map(), right = harness(disk, rpc);
    await left.pullCloudState(); await right.pullCloudState();
    offline = true;
    right.state.reminderMorning = "11:00";
    right.state.notificationPrivacy = "detailed";
    right.state.theme = "system";
    right.state.calendarData.tasks.entries[date].notes = "Local task notes";
    await right.saveState();
    assert.equal(await right.pushCloudState(), false);
    const reopened = harness(disk, rpc);
    assert.equal(reopened.state.reminderMorning, "11:00");
    left.state.reminderTimezone = "Asia/Tokyo";
    left.state.theme = "dark";
    left.state.accent = "green";
    await left.saveState();
    assert.equal(await left.pushCloudState(), true);
    offline = false;
    assert.equal(await reopened.pushCloudState(), false);
    const conflict = reopened.state.localSync.conflict;
    assert.equal(conflict.kind, "reminders");
    assert.equal(conflict.local.reminderMorning, "11:00");
    assert.equal(conflict.remote.reminderTimezone, "Asia/Tokyo");
    assert.equal((await server("pull")).payload.reminderMorning, "10:00");
    const values = globalThis.CrestProgressSync.reminderValues(reopened.state);
    assert.equal(await reopened.resolveReminderSyncConflict(choice, conflict, values), true);
    const { payload } = await server("pull");
    assert.equal(payload.reminderTimezone, choice === "local" ? seed.reminderTimezone : "Asia/Tokyo");
    assert.equal(payload.reminderMorning, choice === "local" ? "11:00" : "10:00");
    assert.equal(payload.notificationPrivacy, "detailed");
    assert.equal(payload.accent, "green");
    assert.equal(payload.theme, "dark");
    assert.equal(payload.calendarData.tasks.entries[date].notes, "Local task notes");
    assert.deepEqual([...reopened.state.localSync.cosmeticNotice], ["theme"]);
    assert.equal(reopened.state.localSync.pending, false);
  }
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
  await a.saveState();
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
  await a.saveState();
  assert.equal(await a.pushCloudState(), false);
  assert.ok((await server("pull")).payload.calendarData.tasks.dayPlans[date].tasks.some(({ id }) => id === "temporary"));
  a = harness(disk, network);
  a.state.calendarData.tasks.dayPlans[date].tasks.pop();
  await a.saveState();
  assert.equal(await a.pullCloudState(), true, a.status());
  assert.deepEqual((await server("pull")).payload.calendarData.tasks.dayPlans[date].tasks.map(({ id }) => id), ["work"]);
  assert.equal(a.state.localSync.pending, false);
});

test("two tabs on the same origin preserve add, complete, move and delete from stale views", async () => {
  const next = "2026-07-15";
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  normalized.calendarData.tasks.dayPlans[date].tasks.push(task("move"), task("remove"));
  const server = rpcServer(normalized);
  const disk = new Map();
  const a = harness(disk, server);
  await a.pullCloudState();
  const b = harness(disk, server);
  const aStore = a.state.calendarData.tasks, bStore = b.state.calendarData.tasks;
  aStore.dayPlans[date].tasks.push(task("tab-A"));
  aStore.entries[date].tasks.move = true;
  bStore.dayPlans[date].tasks.push(task("tab-B"));
  const moving = bStore.dayPlans[date].tasks.find(({ id }) => id === "move");
  bStore.dayPlans[date].tasks = bStore.dayPlans[date].tasks.filter(({ id }) => !["move", "remove"].includes(id));
  bStore.dayPlans[next] = { tasks: [moving], focus: "", updatedAt: checkpoint };
  await Promise.all([a.saveState(), b.saveState()]);
  const stored = JSON.parse(disk.get(userKey)).calendarData.tasks;
  assert.deepEqual(stored.dayPlans[date].tasks.map(({ id }) => id).sort(), ["tab-A", "tab-B", "work"]);
  assert.equal(stored.dayPlans[next].tasks[0].id, "move");
  assert.equal(stored.entries[next].tasks.move, true);
  assert.equal(stored.entries[date].tasks.move, undefined);
  assert.deepEqual(await Promise.all([a.pushCloudState(), b.pushCloudState()]), [true, true]);
  const cloud = await server("pull");
  assert.equal(cloud.revision, 2);
  assert.deepEqual(cloud.payload.calendarData.tasks, stored);
  assert.equal(JSON.parse(disk.get(userKey)).calendarData.tasks.entries[next].tasks.move, true);
});

test("ambiguous acknowledgement after multiple revisions pauses without replay or local loss", async () => {
  const normalized = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const server = rpcServer(normalized);
  const disk = new Map();
  const lostResponse = async (...args) => {
    const result = await server(...args);
    if (args[0] === "push") throw new Error("Response lost after commit");
    return result;
  };
  let a = harness(disk, lostResponse);
  await a.pullCloudState();
  a.state.calendarData.tasks.dayPlans[date].tasks.push(task("old-A"));
  await a.saveState();
  assert.equal(await a.pushCloudState(), false);
  for (const id of ["new-B", "new-C", "new-D"]) {
    const remote = await server("pull");
    const plan = remote.payload.calendarData.tasks.dayPlans[date];
    plan.tasks = plan.tasks.filter((item) => item.id !== "old-A");
    plan.tasks.push(task(id));
    await server("push", {}, { baseRevision: remote.revision, payload: remote.payload });
  }
  a.state.calendarData.tasks.dayPlans[date].tasks.push(task("unsent-A"));
  await a.saveState();
  let attempts = 0;
  const network = (...args) => { if (args[0] === "push") attempts++; return server(...args); };
  a = harness(disk, network);
  assert.equal(await a.pullCloudState(), false);
  assert.equal(a.state.localSync.conflict?.revision, 5, a.status());
  assert.match(a.status(), /Синхронизация приостановлена/);
  a = harness(disk, network);
  assert.equal(await a.pullCloudState(), false);
  assert.equal(attempts, 0, "read before retry, never replay an ambiguous operation");
  const ids = (data) => Array.from(data.calendarData.tasks.dayPlans[date].tasks, ({ id }) => id).sort();
  assert.deepEqual(ids((await server("pull")).payload), ["new-B", "new-C", "new-D", "work"]);
  assert.deepEqual(ids(a.exportProgressState()), ["old-A", "unsent-A", "work"]);
  assert.equal(await a.resolveSyncConflict(), true);
  assert.equal(a.state.localSync.conflict, undefined);
  assert.deepEqual(ids(a.exportProgressState()), ["new-B", "new-C", "new-D", "work"]);
  assert.deepEqual(ids(a.readOrganizerBackups()[0].payload), ["old-A", "unsent-A", "work"]);
  assert.equal((await server("pull")).revision, 5);
  assert.equal(attempts, 0);
});

test("pre-receipt pause resumes only when both possible histories agree", async () => {
  const source = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  const sent = structuredClone(source);
  sent.calendarData.tasks.dayPlans[date].tasks.push(task("accepted"));
  const remote = structuredClone(sent);
  remote.calendarData.tasks.dayPlans[date].tasks.push(task("phone"));
  const disk = new Map([[userKey, JSON.stringify({ ...sent, cloudRevision: 1,
    localSync: { confirmed: source, pending: true, conflict: { revision: 4 }, inFlight: { revision: 1, payload: sent } } })]]);
  const client = harness(disk, async action => {
    assert.equal(action, "pull");
    return { exists: true, payload: remote, revision: 5, updatedAt: checkpoint };
  });
  assert.equal(await client.pullCloudState({ auto: true }), true, client.status());
  assert.equal(client.state.localSync.conflict, undefined);
  assert.equal(client.state.localSync.pending, false);
  assert.equal(client.state.calendarData.tasks.dayPlans[date].tasks.at(-1).id, "phone");
});

if (process.env.CREST_TEST_DB_CONTAINER === "supabase_db_crest") test("local Supabase: offline batch, concurrent writes and receipts", async () => {
  const { execFileSync } = await import("node:child_process");
  const status = execFileSync(process.env.CREST_TEST_SUPABASE || "supabase", ["status", "-o", "env"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const config = Object.fromEntries([...status.matchAll(/^([A-Z_]+)="(.*)"\r?$/gm)].map(([, k, v]) => [k, v]));
  assert.match(config.API_URL, /^http:\/\/127\.0\.0\.1:\d+$/);
  const admin = config.SERVICE_ROLE_KEY, key = config.ANON_KEY;
  const login = { email: crypto.randomUUID() + "@example.test", password: crypto.randomUUID() + "Ab!" };
  async function request(route, token, data) {
    const response = await fetch(config.API_URL + route, { method: "POST", headers: {
      apikey: token === admin ? admin : key, Authorization: "Bearer " + token, "content-type": "application/json"
    }, body: JSON.stringify(data) });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.code || String(response.status)), { code: result.code, details: result });
    return result;
  }
  const { id } = await request("/auth/v1/admin/users", admin, { ...login, email_confirm: true });
  assert.match(id, /^[a-f0-9-]{36}$/);
  execFileSync("docker", ["exec", "supabase_db_crest", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-c",
    "insert into private.crest_app_owners(user_id) values ('" + id + "')"]);
  async function session() {
    const { access_token } = await request("/auth/v1/token?grant_type=password", key, login);
    return (action, _, data) => request("/functions/v1/crest-user-api", access_token, { action, ...data });
  }
  const left = await session(), right = await session();
  const seed = harness(new Map([[userKey, JSON.stringify(v1())]]), null, { preview: true }).exportProgressState();
  await left("push", {}, { baseRevision: 0, clientGeneration: 2, payload: seed });
  const disk = new Map(), b = harness(new Map(), right);
  let online = true;
  const network = (...args) => online ? left(...args) : Promise.reject(new Error("Disconnected"));
  let a = harness(disk, network);
  await a.pullCloudState();
  await b.pullCloudState();
  const rows = client => client.state.calendarData.tasks.dayPlans[date].tasks;
  online = false;
  for (let index = 0; index < 45; index++) {
    rows(a).push(task("batch-" + index));
    await a.saveState();
    if (index === 0) assert.equal(await a.pushCloudState(), false);
    if (index % 10 === 0) a = harness(disk, network);
  }
  for (const title of ["remote-1", "remote-2", "remote-3"]) {
    rows(b)[0].title = title;
    await b.saveState();
    assert.equal(await b.pushCloudState(), true, b.status());
  }
  online = true;
  assert.equal(await a.pullCloudState(), true, a.status());
  await b.pullCloudState();
  assert.equal(new Set(rows(b).map(row => row.id)).size, 46);
  assert.equal(rows(b).length, 46);
  assert.equal(rows(a)[0].title, "remote-3");
  rows(a)[1].title = "A";
  rows(b)[2].title = "B";
  rows(a)[3].title = "first";
  rows(b)[3].title = "second";
  await Promise.all([a.saveState(), b.saveState()]);
  assert.deepEqual(await Promise.all([a.pushCloudState(), b.pushCloudState()]), [true, true]);
  await Promise.all([a.pullCloudState(), b.pullCloudState()]);
  assert.deepEqual(structuredClone(rows(a)), structuredClone(rows(b)));
  assert.equal(rows(a)[1].title, "A");
  assert.equal(rows(a)[2].title, "B");
  assert.ok(["first", "second"].includes(rows(a)[3].title));
  assert.deepEqual(structuredClone(a.state.habitMarksV2), structuredClone(seed.habitMarksV2));
  assert.deepEqual(structuredClone(b.state.habitsV2), structuredClone(seed.habitsV2));
});
