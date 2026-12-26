import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const config = {};
const status = execFileSync(process.env.CREST_TEST_SUPABASE || "supabase", ["status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
for (const line of status.split(/\r?\n/)) {
  const match = line.match(/^([A-Z_]+)="(.*)"$/);
  if (match) config[match[1]] = match[2];
}
const url = config.API_URL;
const db = config.DB_URL;
const admin = config.SERVICE_ROLE_KEY || config.SECRET_KEY;
const publicKey = config.ANON_KEY || config.PUBLISHABLE_KEY;
assert.ok(url && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url), "isolated HTTP endpoint required");
assert.ok(db && /^postgresql:\/\/[^@]+@(127\.0\.0\.1|localhost):\d+\//.test(db), "isolated database required");
assert.ok(admin && publicKey, "test stack keys missing");

const localDbContainer = process.env.CREST_TEST_DB_CONTAINER;
if (localDbContainer) {
  assert.equal(localDbContainer, "supabase_db_crest", "expected Crest's local Docker database");
  const info = JSON.parse(execFileSync("docker", ["container", "inspect", localDbContainer], { encoding: "utf8" }))[0];
  const bindings = info.NetworkSettings.Ports["5432/tcp"] || [];
  assert.ok(bindings.some(binding => binding.HostPort === new URL(db).port), "Docker DB must match local Supabase CLI status");
}
function sql(statement, { output = false } = {}) {
  const flags = ["-X", "-v", "ON_ERROR_STOP=1", ...(output ? ["-At"] : ["-q"]), "-c", statement];
  return localDbContainer
    ? execFileSync("docker", ["exec", localDbContainer, "psql", "-U", "postgres", "-d", "postgres", ...flags], { encoding: "utf8" })
    : execFileSync("psql", [db, ...flags], { encoding: "utf8" });
}

async function request(path, { key = publicKey, token = key, body, headers = {}, method = body === undefined ? "GET" : "POST" } = {}) {
  const response = await fetch(url + path, {
    method,
    headers: { apikey: key, authorization: `Bearer ${token}`, "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  return { status: response.status, data: await response.json().catch(() => null) };
}
const email = `crest-ci-${randomUUID()}@example.test`;
const password = randomUUID() + "Ab!";
const account = await request("/auth/v1/admin/users", {
  key: admin, body: { email, password, email_confirm: true }
});
assert.ok(account.status < 300 && /^[0-9a-f-]{36}$/.test(account.data?.id || ""), "isolated owner creation failed");
const id = account.data.id;
const legacyCode = randomUUID();
const legacyId = createHash("sha256").update(legacyCode).digest("hex");
sql(`insert into private.crest_app_owners(user_id) values ('${id}');
   insert into public.progress_sync(sync_id,payload,revision) values ('${legacyId}','{"calendarData":{}}',1);`);
const login = await request("/auth/v1/token?grant_type=password", { body: { email, password } });
assert.equal(login.status, 200, "owner password login");
const token = login.data.access_token;
const userApi = (body) => request("/functions/v1/crest-user-api", { token, body });
const first = await userApi({ action: "pull" });
assert.equal(first.status, 200, "authorized Edge pull");
assert.equal(first.data.exists, false, "an owner does not need a pre-seeded progress row");
assert.equal(first.data.revision, 0);
const seed = await userApi({ action: "push", baseRevision: 0, payload: { calendarData: {}, schemaVersion: 34 } });
assert.equal(seed.status, 200, "first write and cached V1 request shape");
assert.equal(seed.data.revision, 1);
const secondDevice = await request("/auth/v1/token?grant_type=password", { body: { email, password } });
assert.equal(secondDevice.status, 200);
const sessions = await request("/rest/v1/rpc/crest_list_devices", { token, body: {} });
assert.equal(sessions.status, 200);
const target = sessions.data.find(row => !row.current_device);
assert.ok(target?.id, "second device is listed");
assert.equal((await request("/rest/v1/rpc/crest_revoke_device", { token, body: { p_session: target.id } })).data, true);
const rejected = await request("/functions/v1/crest-user-api", { token: secondDevice.data.access_token, body: { action: "pull" } });
assert.ok([401, 403].includes(rejected.status), "revoked access no longer authorizes Crest");
const refreshRejected = await request("/auth/v1/token?grant_type=refresh_token", { body: { refresh_token: secondDevice.data.refresh_token } });
assert.ok([400, 401, 403].includes(refreshRejected.status), "revoked session cannot refresh");
assert.equal((await userApi({ action: "pull" })).status, 200, "current device retains access");
const newDeviceSession = await request("/auth/v1/token?grant_type=password", { body: { email, password } });
assert.equal(newDeviceSession.status, 200, "fresh authentication after revocation");
assert.equal((await request("/functions/v1/crest-user-api", { token: newDeviceSession.data.access_token,
  body: { action: "pull" } })).status, 200, "fresh session can use Crest");
const denied = [
  await request("/rest/v1/rpc/crest_sync_receipt", { token, body: { p_user_id: id, p_operation_id: randomUUID() } }),
  await request("/rest/v1/rpc/crest_commit_tracked", { token, body: {
    p_user_id: id, p_session_id: randomUUID(), p_base_revision: 1, p_payload: {}, p_operation_id: randomUUID()
  } }),
  await request("/rest/v1/progress_sync", { token, body: { sync_id: `user:${id}`, user_id: id, payload: {} } }),
  await request(`/rest/v1/progress_sync?user_id=eq.${id}`, { token, method: "PATCH", body: { payload: {} } }),
  await request("/rest/v1/rpc/crest_push_progress", { token, body: { p_base_revision: 1, p_payload: {} } }),
  await request("/rest/v1/rpc/crest_commit_progress", { token, body: {
    p_user_id: id, p_session_id: randomUUID(), p_base_revision: 1, p_payload: {}
  } })
];
for (const result of denied) assert.ok(result.status === 403 || result.status === 404, "direct write must be rejected");
assert.equal((await userApi({ action: "push", baseRevision: 1, payload: { unknownField: true } })).status, 400);
assert.equal((await userApi({ action: "pull" })).data.revision, 1);
const endpoint = "https://push.example.test/" + randomUUID();
const subscription = await userApi({ action: "subscribe",
  subscription: { endpoint, keys: { p256dh:"B".repeat(87), auth:"A".repeat(22) } },
  deviceName:"CI", timezone:"Europe/Moscow", morningTime:"10:00", eveningTime:"16:00",
  privacyMode:"detailed", reminderDays:{} });
assert.equal(subscription.status, 200, "synthetic subscription recorded without sending");
const syncId = randomUUID();
const push = await userApi({ action: "push", operationId: syncId, baseRevision: 1, payload: { calendarData: {}, theme: "system",
  reminderTimezone:"Asia/Tokyo", reminderMorning:"08:45", reminderEvening:"19:20", notificationPrivacy:"neutral" } });
assert.equal(push.status, 200, "authorized Edge push");
assert.equal(push.data.revision, 2);
assert.equal(push.data.remindersUpdated,true);
assert.equal((await userApi({ action: "pull", operationId: syncId })).data.appliedRevision, 2);
assert.equal((await userApi({ action: "pull", operationId: randomUUID() })).data.appliedRevision, null);
assert.equal((await userApi({ action: "pull", operationId: "invalid" })).status, 400);
const duplicate = await userApi({ action: "push", clientGeneration: 2, operationId: syncId,
  baseRevision: 1, payload: { calendarData: {} } });
assert.equal(duplicate.status, 409);
assert.equal(duplicate.data.appliedRevision, 2);
const readSettings = () => sql(
  `select timezone, to_char(morning_time, 'HH24:MI'), to_char(evening_time, 'HH24:MI'), privacy_mode
   from public.push_subscriptions where user_id = '${id}' and endpoint = '${endpoint}';`, { output: true }).trim();
assert.equal(readSettings(), "Asia/Tokyo|08:45|19:20|neutral");
const staleUser = await userApi({ action: "push", baseRevision: 1, payload: { calendarData: {}, theme: "dark" } });
assert.equal(staleUser.status, 409);
assert.equal(staleUser.data.payload.theme, "system");
assert.equal(readSettings(), "Asia/Tokyo|08:45|19:20|neutral");
assert.equal((await userApi({action:"unsubscribe",endpoint})).status,200);
assert.equal(readSettings(), "");
const cronSecret = randomUUID();
const cronHash = createHash("sha256").update(cronSecret).digest("hex");
sql(`insert into public.crest_server_secrets(name,value) values ('cron_secret_hash','${cronHash}')
  on conflict (name) do update set value=excluded.value;`);
const dispatch = (headers) => request("/functions/v1/crest-cron-dispatch", { headers, body: { action: "dispatch" } });
assert.equal((await dispatch({ "x-cron-secret": "wrong-local-secret" })).status, 401);
const cron = await dispatch({ "x-cron-secret": cronSecret });
assert.equal(cron.status, 200, "scheduled Edge dispatcher can read the upgraded schema");
assert.equal(cron.data.sent, 0, "no external push in the isolated test");
const legacyUser = (body) => request("/functions/v1/crest-api", { token, body });
const staleLegacy = await legacyUser({ action: "push", baseRevision: 1, payload: { calendarData: {} } });
assert.equal(staleLegacy.status, 409, `legacy revision check: ${staleLegacy.data?.code || "no error code"}`);
assert.equal((await legacyUser({ action: "push", baseRevision: 2, payload: { unknownField: true } })).status, 400);
const migrateLegacy = (baseRevision) => legacyUser({ action: "push", baseRevision, legacyCode, payload: { calendarData: {} } });
assert.equal((await migrateLegacy(1)).data.code, "REVISION_CONFLICT");
const migrated = await migrateLegacy(2);
assert.equal(migrated.status, 200);
assert.equal(migrated.data.revision, 3);
assert.equal((await migrateLegacy(3)).data.code, "LEGACY_ALREADY_IMPORTED");
assert.equal((await userApi({ action: "pull" })).data.revision, 3);
const promoted = await userApi({ action: "push", baseRevision: 3, clientGeneration: 2,
  payload: { calendarData: {}, schemaVersion: 35, uiLanguage: "en" } });
assert.equal(promoted.status, 200, "compatible V2 writer");
assert.equal(promoted.data.revision, 4);
for (const write of [userApi, legacyUser]) {
  const rejectedOld = await write({ action: "push", baseRevision: 4, payload: { schemaVersion: 34, calendarData: {} } });
  assert.equal(rejectedOld.status, 409, "cached V1 client cannot replace V2 history");
  assert.equal(rejectedOld.data.code, "CLIENT_UPDATE_REQUIRED");
}
assert.equal((await userApi({ action: "pull" })).data.payload.uiLanguage, "en");
assert.equal((await userApi({ action: "pull", operationId: syncId })).data.appliedRevision, 2);
const create = await request("/rest/v1/rpc/crest_create_agent", {
  token, body: { p_name: "Test", p_mode: "confirm", p_scopes: ["schedule.read", "task.create"] }
});
assert.equal(create.status, 200, "issue limited test agent");
assert.match(create.data, /^[0-9a-f]{64}$/);
const agentApi = (body) => request("/functions/v1/crest-agent-api", { token: create.data, body });
const init = await agentApi({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
assert.equal(init.status, 200);
assert.equal(init.data.result.serverInfo.name, "Crest");
const args = { date: "2026-12-06", title: "Test task" };
const pending = await agentApi({ action: "task.create", args });
assert.equal(pending.status, 200);
assert.equal(pending.data.status, "pending");
const proposal_id = pending.data.proposal_id;
assert.equal((await agentApi({ action: "task.create", args, proposal_id })).status, 403);
const approval = await request("/rest/v1/rpc/crest_review_proposal", {
  token, body: { p_id: proposal_id, p_approve: true }
});
assert.equal(approval.data, true);
assert.equal((await agentApi({ action: "task.create", args, proposal_id })).status, 200);
assert.equal((await agentApi({ action: "task.create", args, proposal_id })).status, 403);
const read = await agentApi({ jsonrpc: "2.0", id: 2, method: "tools/call", params: {
  name: "schedule_read", arguments: { args: { start: args.date, end: args.date } }
} });
assert.equal(JSON.parse(read.data.result.content[0].text).tasks[0].title, args.title);
const backup = await request("/rest/v1/rpc/crest_create_backup", { token, body: {} });
assert.equal(backup.status, 200);
const restored = await request("/rest/v1/rpc/crest_read_backup", { token, body: { p_id: backup.data } });
assert.equal(restored.data.calendarData.tasks.dayPlans[args.date].tasks[0].title, args.title);
const nextArgs = { ...args, title: "Needs a fresh approval" };
const next = await agentApi({ action: "task.create", args: nextArgs });
assert.equal(next.data.status, "pending");
assert.equal((await request("/rest/v1/rpc/crest_review_proposal", {
  token, body: { p_id: next.data.proposal_id, p_approve: true }
})).data, true);
const current = (await userApi({ action: "pull" })).data;
assert.equal((await userApi({ action: "push", baseRevision: current.revision, clientGeneration: 2,
  payload: { ...current.payload, theme: "dark" } })).status, 200);
const stale = await agentApi({ action: "task.create", args: nextArgs, proposal_id: next.data.proposal_id });
assert.equal(stale.status, 409);
assert.equal(stale.data.code, "STALE_PROPOSAL");
const ownerRpc = (name, body = {}) => request(`/rest/v1/rpc/${name}`, { token, body });
const conf = await ownerRpc("crest_read_settings");
assert.equal(conf.data.api_enabled, true);
assert.equal((await ownerRpc("crest_update_settings", { p_patch: { api_enabled: false, backup_frequency: "weekly" } })).data.backup_frequency, "weekly");
assert.equal((await agentApi({ action: "schedule.read", args: { start: args.date, end: args.date } })).status, 401);
assert.equal((await agentApi({ jsonrpc: "2.0", id: 3, method: "tools/list" })).status, 200);
assert.equal((await ownerRpc("crest_update_settings", { p_patch: { api_enabled: true, mcp_enabled: false } })).data.mcp_enabled, false);
assert.equal((await agentApi({ jsonrpc: "2.0", id: 4, method: "initialize" })).status, 401);
assert.equal((await agentApi({ action: "schedule.read", args: { start: args.date, end: args.date } })).status, 200);
const history = await ownerRpc("crest_list_backups_with_size");
assert.ok(history.data.some((item) => item.id === backup.data && item.size_bytes > 0));
const audit = await ownerRpc("crest_security_log");
assert.equal(audit.status, 200);
assert.ok(audit.data.every((item) => Object.keys(item).sort().join() === "action,created_at,device"));
const restoreId = randomUUID();
const beforeRestore = (await userApi({ action: "pull" })).data;
const restoredHistory = { ...beforeRestore.payload, calendarData: {} };
for (let index = 0; index < 1250; index++) {
  const day = new Date(Date.UTC(2020, 0, index + 1)).toISOString().slice(0, 10);
  const store = restoredHistory.calendarData.tasks ??= { dayPlans: {}, entries: {} };
  store.dayPlans[day] = { tasks: Array.from({ length: 8 }, (_, j) => ({
    id: `restore-${index}-${j}`, title: "Тест / QA task", type: "work", meta: "Заметка / Notes",
    startTime: "23:00", endTime: "00:30", createdAt: "2020-01-01T10:00:00Z", updatedAt: "2020-01-01T10:00:00Z"
  })) };
}
const restoreCommand = { action: "restore", operationId: restoreId, baseRevision: beforeRestore.revision, payload: restoredHistory };
assert.equal((await userApi({ action: "restore_status", operationId: restoreId })).data.status, "unknown");
const restoreWrite = await userApi(restoreCommand);
assert.equal(restoreWrite.status, 200, `Restore HTTP error code: ${restoreWrite.data?.code || "not available"}`);
assert.equal(restoreWrite.data.status, "applied");
assert.equal(restoreWrite.data.revision, beforeRestore.revision + 1);
const retry = await userApi(restoreCommand);
assert.equal(retry.data.revision, restoreWrite.data.revision);
assert.equal(retry.data.backup_id, restoreWrite.data.backup_id);
const receipt = await userApi({ action: "restore_status", operationId: restoreId });
assert.deepEqual(receipt.data.payload, restoredHistory);
const safety = await ownerRpc("crest_read_backup", { p_id: receipt.data.backup_id });
assert.deepEqual(safety.data, beforeRestore.payload);
const laterRevision = await userApi({ action: "push", baseRevision: receipt.data.revision, clientGeneration: 2,
  payload: { ...restoredHistory, theme: "system" } });
assert.equal(laterRevision.status, 200);
const oldReceipt = await userApi({ action: "restore_status", operationId: restoreId });
assert.equal(oldReceipt.data.applied_revision, receipt.data.applied_revision);
assert.equal(oldReceipt.data.revision, laterRevision.data.revision);
assert.equal(oldReceipt.data.payload.theme, "system");
console.log("Restore round-trip: 10000 tasks, duplicate receipt, one safety backup, subsequent revision retained.");
console.log("Isolated Auth, Edge sync, agent transports/approval/replay, audit, and backup round-trip passed.");

// Use the browser's real SDK and its recovery storage adapter, with loopback-only transport.
const mailpit = new URL(config.MAILPIT_URL || config.INBUCKET_URL || "http://127.0.0.1:54324");
const loopback = candidate => candidate.protocol === "http:" && ["127.0.0.1", "localhost"].includes(candidate.hostname)
  && !candidate.username && !candidate.password;
assert.ok(loopback(mailpit), "isolated Mailpit required");
const api = new URL(url);
const redirect = new URL("http://127.0.0.1:3000/?recovery=1");
async function localFetch(input, init) {
  const target = new URL(input);
  if (!loopback(target) || ![api.port, mailpit.port].includes(target.port)) throw new Error("Non-test endpoint");
  return fetch(target, { ...init, redirect: "manual", signal: AbortSignal.timeout(10000) });
}
const bundle = readFileSync(new URL("../vendor/supabase-2.110.3.js", import.meta.url), "utf8");
const clientSource = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const recoveryFactory = clientSource.slice(clientSource.indexOf("  function passwordRecoveryClient("),
  clientSource.indexOf("  async function handleRecoveryReturn("));
const disk = new Map();
function openRecoveryClient() {
  const context = createContext({ URL, URLSearchParams, Headers, TextEncoder, TextDecoder, Buffer, WebSocket, btoa, atob,
    setTimeout, clearTimeout, console, crypto, fetch: localFetch, supabaseUrl: url, cloudPublishableKey: publicKey,
    localStorage: { getItem: key => disk.get(key) ?? null, setItem: (key, value) => disk.set(key, value),
      removeItem: key => disk.delete(key) } });
  runInContext(bundle, context);
  return runInContext(`let recoveryClient; const recoveryStorageKey = "crest-recovery-auth-v2";
    const window = { supabase }; ${recoveryFactory}; passwordRecoveryClient()`, context).auth;
}

async function requestTestRecovery() {
  const address = `crest-recovery-${randomUUID()}@example.test`;
  const oldPassword = randomUUID() + "Ab!";
  const user = await request("/auth/v1/admin/users", {
    key: admin, body: { email: address, password: oldPassword, email_confirm: true }
  });
  assert.ok(user.status < 300 && /^[0-9a-f-]{36}$/.test(user.data?.id || ""), "isolated recovery user created");
  assert.equal((await openRecoveryClient().resetPasswordForEmail(address, { redirectTo: redirect.href })).error, null);
  const search = new URL("/api/v1/search", mailpit);
  search.searchParams.set("query", `to:${address}`);
  search.searchParams.set("limit", "1");
  let messageId;
  for (let attempt = 0; attempt < 20 && !messageId; attempt++) {
    const result = await localFetch(search);
    if (result.ok) messageId = (await result.json()).messages?.[0]?.ID;
    if (!messageId) await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.ok(messageId, "test recovery email captured");
  const mail = await (await localFetch(new URL("/api/v1/message/" + encodeURIComponent(messageId), mailpit))).json();
  const link = (String(mail.Text || "") + "\n" + String(mail.HTML || "")).match(/https?:\/\/[^\s<>"']+\/auth\/v1\/verify\?[^\s<>"')]+/)?.[0];
  assert.ok(link, "recovery link in captured message");
  const verify = new URL(link.replaceAll("&amp;", "&"));
  assert.ok(loopback(verify) && verify.port === api.port && verify.pathname === "/auth/v1/verify", "loopback recovery link");
  return { address, oldPassword, id: user.data.id, verify };
}

async function recoveryDestination(link) {
  const response = await localFetch(link);
  assert.ok([302, 303].includes(response.status), "Auth redirects after processing link");
  const destination = new URL(response.headers.get("location"));
  assert.ok(loopback(destination) && destination.port === redirect.port, "recovery redirect stays local");
  return destination;
}

const reset = await requestTestRecovery();
const destination = await recoveryDestination(reset.verify);
assert.equal(destination.searchParams.get("recovery"), "1");
const code = destination.searchParams.get("code");
assert.ok(code, "PKCE recovery code returned");
const withSession = openRecoveryClient();
const exchanged = await withSession.exchangeCodeForSession(code);
assert.equal(exchanged.error, null);
assert.equal(exchanged.data.redirectType, "recovery");
assert.equal(exchanged.data.user.id, reset.id);
assert.equal((await openRecoveryClient().getSession()).data.session, null, "recovery session is not persisted");
assert.equal(disk.size, 0, "verifier is cleared and no tokens are written to shared storage");
const newPassword = randomUUID() + "Ab!";
assert.equal((await withSession.updateUser({ password: newPassword })).error, null);
assert.equal((await withSession.signOut({ scope: "local" })).error, null);
assert.equal((await request("/auth/v1/token?grant_type=password", {
  body: { email: reset.address, password: reset.oldPassword }
})).status, 400, "old password no longer accepted");
assert.equal((await request("/auth/v1/token?grant_type=password", {
  body: { email: reset.address, password: newPassword }
})).status, 200, "new password works");
assert.equal((await recoveryDestination(reset.verify)).searchParams.has("code"), false, "used email link cannot yield another code");
assert.ok((await openRecoveryClient().exchangeCodeForSession(code)).error, "a used code cannot restore a session");

const expired = await requestTestRecovery();
sql(`update auth.users set recovery_sent_at = now() - interval '2 days' where id = '${expired.id}';`);
assert.equal((await recoveryDestination(expired.verify)).searchParams.has("code"), false, "expired email link cannot yield a code");
console.log("Isolated Mailpit recovery passed: real SDK, PKCE exchange, new password, used and expired links.");
