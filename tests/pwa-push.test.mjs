import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { validateReminderDays } from "../supabase/functions/_shared/validation.ts";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const script = read("script.js");
const range = (start, end) => script.slice(script.indexOf(start), script.indexOf(end));
const old = "https://push.example.test/old";
const next = "https://push.example.test/next";
function page() {
  const calls = [];
  const state = { remindersEnabled: true, notificationEndpoint: old };
  let endpoint = next;
  const ctx = {
    state, storageKey: "test", notificationOperation: Promise.resolve(), confirmedNotificationEndpoint: undefined,
    navigator: { serviceWorker: { getRegistration: async () => ({ active: true, pushManager: {
      getSubscription: async () => endpoint && { endpoint, unsubscribe: async () => { calls.push("local"); endpoint = null; } },
      subscribe: async () => ({ endpoint: endpoint = next })
    } }) } },
    Notification: { permission: "granted" }, readRestoreOperation: () => false, pushSupported: () => true,
    getSyncSettings: () => ({}), cloudRequest: async (method, _, body) => calls.push([method, body.endpoint]),
    persistProgress: async () => calls.push(["persist", state.notificationEndpoint]),
    registerNotificationSubscription: async subscription => calls.push(["register", subscription.endpoint]),
    renderReminderSettings: () => {}, reminderStatus: {}, t: x => x, setReminderStatus: x => calls.push(x),
    progressSync: {}, urlBase64ToUint8Array: () => [], vapidPublicKey: ""
  };
  const api = runInNewContext([
    range("  async function flushDisabledNotification", "  function saveReminderValues"),
    range("  function queueNotificationUpdate", "  async function registerNotificationSubscription"),
    "({ refreshNotificationSubscription })"
  ].join("\n"), ctx);
  return { ...api, ctx, calls, state };
}

test("rotation keeps the previous server endpoint until revocation is acknowledged", async () => {
  const { ctx, state, calls, refreshNotificationSubscription } = page();
  const send = ctx.cloudRequest;
  ctx.cloudRequest = async () => { throw new Error("offline"); };
  assert.equal(await refreshNotificationSubscription(), false);
  assert.equal(state.notificationEndpoint, old);
  assert.equal(state.remindersEnabled, true);
  ctx.cloudRequest = send;
  assert.equal(await refreshNotificationSubscription(), true);
  assert.equal(state.notificationEndpoint, next);
  assert.deepEqual(calls.slice(1), [["unsubscribe", old], ["persist", next], ["register", next]]);
});

test("a lost server response keeps the new endpoint pending and retries without losing intent", async () => {
  const { ctx, state, calls, refreshNotificationSubscription } = page();
  const register = ctx.registerNotificationSubscription;
  ctx.registerNotificationSubscription = async () => { throw new Error("response lost"); };
  assert.equal(await refreshNotificationSubscription(), false);
  assert.equal(state.notificationEndpoint, next);
  assert.equal(ctx.confirmedNotificationEndpoint, undefined);
  ctx.registerNotificationSubscription = register;
  assert.equal(await refreshNotificationSubscription(), true);
  assert.equal(ctx.confirmedNotificationEndpoint, next);
  assert.equal(calls.filter(item => item[0] === "unsubscribe").length, 1);
});

test("disabling or revoking permission cleans up old and rotated addresses without re-registering", async () => {
  for (const explicit of [true, false]) {
    const { ctx, state, calls, refreshNotificationSubscription } = page();
    if (explicit) state.remindersEnabled = false;
    else ctx.Notification.permission = "denied";
    assert.equal(await refreshNotificationSubscription(), true);
    assert.equal(state.notificationEndpoint, undefined);
    assert.deepEqual(calls, ["local", ["unsubscribe", old], ["unsubscribe", next], ["persist", undefined]]);
  }
});

test("offline disable revokes the browser subscription and retries the known server endpoint", async () => {
  const { ctx, state, calls, refreshNotificationSubscription } = page();
  state.remindersEnabled = false;
  const send = ctx.cloudRequest;
  ctx.cloudRequest = async () => { throw new Error("offline"); };
  assert.equal(await refreshNotificationSubscription(), false);
  assert.deepEqual(calls, ["local"]);
  assert.equal(state.notificationEndpoint, old);
  ctx.cloudRequest = send;
  assert.equal(await refreshNotificationSubscription(), true);
  assert.equal(state.notificationEndpoint, undefined);
  assert.deepEqual(calls, ["local", ["unsubscribe", old], ["persist", undefined]]);
});

test("wide reminder schedules obey both the per-day and total request limits", () => {
  const days = runInNewContext(range("  function buildReminderDays", "  function renderReminderSettings") +
    "\nbuildReminderDays()", {
    state: {}, TextEncoder, currentDayDate: () => new Date(2026, 0, 1),
    formatKey: date => new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString().slice(0, 10),
    agendaRows: () => Array.from({ length: 170 }, (_, i) =>
      ({ id: "task-" + i, done: false, task: { title: "Т".repeat(160) } }))
  });
  assert.equal(days["2026-01-01"].total, 170);
  assert.equal(days["2026-01-01"].incomplete.length, 100);
  assert.ok(Object.keys(days).length < 46);
  assert.doesNotThrow(() => validateReminderDays(days));
});

test("worker handles malformed push and keeps notification clicks in the installed app", async () => {
  const handlers = {};
  const opened = [];
  const notifications = [];
  const scope = "https://example.test/Crest/";
  runInNewContext(read("sw.js"), { URL, self: {
    location: { origin: "https://example.test", href: scope + "sw.js" },
    addEventListener: (type, callback) => handlers[type] = callback,
    registration: { scope, showNotification: async (...args) => notifications.push(args) },
    clients: { matchAll: async () => [{ url: "https://example.test/other", navigate: () => assert.fail() }],
      openWindow: async address => opened.push(address) }
  } });
  async function dispatch(type, data) {
    let task;
    handlers[type]({ ...data, waitUntil: promise => { task = promise; } });
    await task;
  }
  await dispatch("push", { data: { json: () => { throw new SyntaxError(); } } });
  assert.equal(notifications[0][0], "Crest");
  await dispatch("notificationclick", { notification: { close() {}, data: { url: "https://example.net/" } } });
  await dispatch("notificationclick", { notification: { close() {}, data: { url: scope + "?date=2026-12-16" } } });
  assert.deepEqual(opened, [scope + "index.html", scope + "?date=2026-12-16"]);
  await dispatch("pushsubscriptionchange", {});
});

test("a worker is not promoted until its required shell has been cached", async () => {
  for (const result of ["current", "missing asset", "stale HTML"]) {
    const handlers = {};
    const scope = "https://example.test/Crest/";
    let promoted = false;
    let finishAssets;
    const assets = new Promise((resolve, rejectAssets) => {
      finishAssets = () => result === "missing asset" ? rejectAssets(new Error(result)) : resolve();
    });
    runInNewContext(read("sw.js"), {
      URL, Request, caches: { open: async () => ({
        addAll: (requests) => {
          assert.ok(requests.every((request) => request.cache === "reload" && request.url.startsWith(scope)));
          return assets;
        },
        match: async () => ({ text: async () => result === "current" ? read("index.html") : '<script src="script.js?v=46"></script>' }),
        add: async () => {}
      }) },
      self: { registration: { scope }, addEventListener: (type, callback) => handlers[type] = callback,
        skipWaiting: async () => { promoted = true; } }
    });
    let install;
    handlers.install({ waitUntil: promise => { install = promise; } });
    assert.equal(promoted, false);
    finishAssets();
    if (result !== "current") await assert.rejects(install, /missing asset|does not match/);
    else await install;
    assert.equal(promoted, result === "current");
  }
});

test("retired editor and theme assets cannot be precached or rendered", () => {
  for (const file of ["index.html", "styles.css", "messages.js", "script.js", "sw.js"]) {
    assert.doesNotMatch(read(file), /dayNotes|energyRange|schedule-details|notes-area|knight|loadPill|dayFocus|profile-modal|data-profile-page/);
  }
  for (const name of ["knight-background.webp", "knight-hall-desktop.webp", "knight-hall-mobile.webp"]) {
    assert.equal(existsSync(new URL("../" + name, import.meta.url)), false);
  }
  for (const match of read("sw.js").matchAll(/"(\.\/[^"?]+)(?:\?[^"]*)?"/g)) {
    assert.ok(existsSync(new URL("../" + match[1], import.meta.url)), match[1]);
  }
});
