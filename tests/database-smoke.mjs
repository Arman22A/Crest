import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const engine = process.env.CREST_TEST_PGLITE;
if (!engine) throw new Error("Set CREST_TEST_PGLITE to the installed PGlite module path");
const { PGlite } = await import(pathToFileURL(engine));
const db = new PGlite();
const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const session = "33333333-3333-4333-8333-333333333333";
const now = "2026-12-06";
const scalar = async (sql, params) => (await db.query(sql, params)).rows[0].value;
try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create schema private; create schema cron; create schema extensions;
    create table auth.users(id uuid primary key,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
    create table auth.sessions(id uuid primary key,user_id uuid,user_agent text,refreshed_at timestamp,
      updated_at timestamptz,created_at timestamptz,not_after timestamptz);
    create table auth.audit_log_entries(payload json,created_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('crest.uid',true),'')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select jsonb_build_object('session_id','${session}') $$;
    create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
    create function extensions.gen_random_bytes(integer) returns bytea language sql as $$select decode(repeat('ab',$1),'hex')$$;
    create function extensions.digest(text,text) returns bytea language sql as $$select sha256(convert_to($1,'UTF8'))$$;
    create table private.crest_app_owners(user_id uuid primary key);
    create function private.is_crest_owner() returns boolean language sql as $$
      select exists(select 1 from private.crest_app_owners where user_id=auth.uid()) $$;
    create table public.progress_sync(sync_id text primary key,user_id uuid unique,payload jsonb,revision bigint,updated_at timestamptz);
    create table public.push_subscriptions(sync_id text,user_id uuid,updated_at timestamptz);
    create function public.crest_push_progress(bigint,jsonb) returns bool language sql as $$select true$$;
    grant select,insert,update on public.progress_sync to authenticated;
    insert into auth.users values ('${owner}',now(),null,null),('${other}',now(),null,null);
    insert into private.crest_app_owners values ('${owner}');
    insert into auth.sessions(id,user_id,user_agent,created_at) values ('${session}','${owner}','Test Browser',now());
    insert into public.progress_sync values ('user:${owner}','${owner}','{"calendarData":{"test":{}}}',1,now()),('fixture-legacy',null,'{}',1,now());
    insert into public.push_subscriptions values ('fixture-legacy',null,now());`);
  for (const migration of ["20261206034411_crest_v2_backup_and_devices", "20261206034816_crest_v2_agent_access",
    "20261206120449_crest_v2_settings", "20261206162754_crest_v2_guard_progress_writes"]) {
    await db.exec(readFileSync(new URL(`../supabase/migrations/${migration}.sql`, import.meta.url), "utf8"));
  }
  await db.exec(`select private.crest_capture_backups(); select set_config('crest.uid','${owner}',false); set role authenticated;`);
  assert.equal(await scalar("select public.crest_is_owner() as value"), true);
  assert.equal((await db.query("select * from public.crest_list_backups()")).rows.length, 3);
  const backup = await scalar("select public.crest_create_backup() as value");
  await assert.rejects(() => db.query("update public.progress_sync set payload='{}'"), /permission denied/);
  await assert.rejects(() => db.query("insert into public.progress_sync(user_id,payload) values ($1,'{}')", [other]), /permission denied/);
  const write = (revision, id = session) => scalar(
    "select result_status as value from public.crest_commit_progress($1,$2,$3,'{\"calendarData\":{}}')", [owner, id, revision]);
  await assert.rejects(() => write(1), /permission denied/);
  assert.deepEqual(await scalar("select public.crest_read_backup($1) as value", [backup]), { calendarData: { test: {} } });
  assert.equal(await scalar("select public.crest_rename_device($1,$2) as value", [session, "QA"]), true);
  const token = await scalar("select public.crest_create_agent('QA','confirm',array['task.create']) as value");
  const { createHash } = await import("node:crypto");
  const hash = createHash("sha256").update(token).digest("hex");
  const args = JSON.stringify({ date: now, title: "Test" });
  const begin = (proposal = null, action = "task.create") => scalar(
    "select public.crest_agent_begin($1,$2,$3,$4) as value", [hash, action, args, proposal]);
  await assert.rejects(() => begin(), /permission denied/);
  await db.exec("reset role; set role service_role");
  assert.equal((await begin(null, "task.delete")).error, "SCOPE_DENIED");
  const pending = await begin();
  assert.ok(pending.proposal_id);
  assert.equal((await begin(pending.proposal_id)).error, "APPROVAL_REQUIRED");
  await db.exec("reset role; set role authenticated");
  assert.equal(await scalar("select public.crest_review_proposal($1,true) as value", [pending.proposal_id]), true);
  await db.exec("reset role; set role service_role");
  const commit = () => scalar("select public.crest_agent_finish($1,$2,$3,$4,1,$5) as value",
    [hash, "task.create", args, pending.proposal_id, '{"calendarData":{}}']);
  assert.equal(await commit(), true);
  assert.equal(await commit(), false);
  await assert.rejects(() => write(2, other), (error) => error.code === "42501");
  assert.equal(await write(1), "conflict");
  assert.equal(await write(2), "saved");
  const importLegacy = (revision) => scalar(
    "select result_status as value from public.crest_commit_progress($1,$2,$3,'{}','fixture-legacy')", [owner, session, revision]);
  assert.equal(await importLegacy(2), "conflict");
  assert.equal(await importLegacy(3), "saved");
  assert.equal(await importLegacy(4), "legacy_claimed");
  await db.exec(`reset role;
    insert into auth.audit_log_entries values
      ('{"actor_id":"${owner}","action":"login","traits":{"user_agent":"Mozilla Windows"},"token":"hidden"}',now()),
      ('{"actor_id":"${other}","action":"login"}',now());
    set role authenticated;`);
  assert.equal(await scalar("select revision as value from public.progress_sync where user_id=$1", [owner]), 4);
  assert.deepEqual((await db.query("select action,device from public.crest_security_log()")).rows, [{ action: "login", device: "Windows" }]);
  assert.ok((await db.query("select * from public.crest_list_backups_with_size()")).rows.every((row) => row.size_bytes > 0));
  const patch = (value) => scalar("select public.crest_update_settings($1) as value", [JSON.stringify(value)]);
  assert.equal((await patch({ api_enabled: false })).mcp_enabled, true);
  assert.equal((await patch({ backup_frequency: "weekly" })).api_enabled, false);
  await assert.rejects(() => patch({ api_enabled: "false" }), /invalid_parameter_value|22023/);
  const transport = (channel) => scalar("select public.crest_agent_transport_allowed($1,$2) as value", [hash, channel]);
  await assert.rejects(() => transport("mcp"), /permission denied/);
  await db.exec("reset role; set role service_role");
  assert.equal(await transport("api"), false);
  assert.equal(await transport("mcp"), true);
  await db.exec("reset role; delete from private.crest_backups where kind <> 'manual'; select private.crest_capture_backups(); set role authenticated");
  assert.deepEqual((await db.query("select kind from public.crest_list_backups() order by kind")).rows.map((row) => row.kind), ["manual", "weekly"]);
  const agentId = await scalar("select public.crest_agent_settings()->'agents'->0->>'id' as value");
  assert.equal(await scalar("select public.crest_update_agent($1,'QA','observe',array['schedule.read'],'api') as value", [agentId]), true);
  await db.exec("reset role; set role service_role");
  assert.equal(await transport("mcp"), false);
  await db.exec(`reset role; select set_config('crest.uid','${other}',false); set role authenticated`);
  assert.equal(await scalar("select public.crest_is_owner() as value"), false);
  assert.equal((await db.query("select * from public.crest_list_backups()")).rows.length, 0);
  assert.equal((await db.query("select * from public.crest_list_devices()")).rows.length, 0);
  assert.equal(await scalar("select public.crest_read_settings() as value"), null);
  assert.equal((await db.query("select * from public.crest_security_log()")).rows.length, 0);
  await assert.rejects(() => patch({ mcp_enabled: true }), /insufficient_privilege|42501/);
  console.log("Migrations passed with stub Auth/Cron: write grants, revisions, one-time legacy transfer, backups, cadence, devices, audit, ownership, transport, approval and replay.");
} finally {
  await db.close();
}
