import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

const config = {};
const status = execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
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

async function request(path, { key = publicKey, token = key, body, method = body === undefined ? "GET" : "POST" } = {}) {
  const response = await fetch(url + path, {
    method,
    headers: { apikey: key, authorization: `Bearer ${token}`, "content-type": "application/json" },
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
execFileSync("psql", [db, "-v", "ON_ERROR_STOP=1", "-q", "-c",
  `insert into private.crest_app_owners(user_id) values ('${id}');
   insert into public.progress_sync(sync_id,user_id,payload,revision)
   values ('user:${id}','${id}','{"calendarData":{}}',1), ('${legacyId}',null,'{"calendarData":{}}',1);`], { stdio: "ignore" });
const login = await request("/auth/v1/token?grant_type=password", { body: { email, password } });
assert.equal(login.status, 200, "owner password login");
const token = login.data.access_token;
const userApi = (body) => request("/functions/v1/crest-user-api", { token, body });
const first = await userApi({ action: "pull" });
assert.equal(first.status, 200, "authorized Edge pull");
assert.equal(first.data.revision, 1);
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
const push = await userApi({ action: "push", baseRevision: 1, payload: { calendarData: {}, theme: "system",
  reminderTimezone:"Asia/Tokyo", reminderMorning:"08:45", reminderEvening:"19:20", notificationPrivacy:"neutral" } });
assert.equal(push.status, 200, "authorized Edge push");
assert.equal(push.data.revision, 2);
assert.equal(push.data.remindersUpdated,true);
const readSettings = () => execFileSync("psql", [db, "-v", "ON_ERROR_STOP=1", "-At", "-c",
  `select timezone, to_char(morning_time, 'HH24:MI'), to_char(evening_time, 'HH24:MI'), privacy_mode
   from public.push_subscriptions where user_id = '${id}' and endpoint = '${endpoint}';`],
{ encoding:"utf8" }).trim();
assert.equal(readSettings(), "Asia/Tokyo|08:45|19:20|neutral");
const staleUser = await userApi({ action: "push", baseRevision: 1, payload: { calendarData: {}, theme: "dark" } });
assert.equal(staleUser.status, 409);
assert.equal(staleUser.data.payload.theme, "system");
assert.equal(readSettings(), "Asia/Tokyo|08:45|19:20|neutral");
assert.equal((await userApi({action:"unsubscribe",endpoint})).status,200);
assert.equal(readSettings(), "");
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
assert.equal((await userApi({ action: "push", baseRevision: current.revision,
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
console.log("Isolated Auth, Edge sync, agent transports/approval/replay, audit, and backup round-trip passed.");
