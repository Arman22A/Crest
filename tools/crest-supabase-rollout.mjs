// Emits SQL for review. This tool never connects to a database or runs a deploy.
import { readFileSync } from "node:fs";

const baseline = [
  "20260714002758", "20260714005920", "20260714010321", "20260714010506", "20260714134416",
  "20260714142126", "20260826182834", "20260826183030", "20260826183231", "20260827134749"
];
const migrations = [
  "20261206034411_crest_v2_backup_and_devices",
  "20261206034816_crest_v2_agent_access",
  "20261206120449_crest_v2_settings",
  "20261206162754_crest_v2_guard_progress_writes",
  "20261207183000_crest_rest_write_guard",
  "20261207210000_crest_confirm_reminder_preferences",
  "20261208010857_crest_notification_locale",
  "20261208013313_crest_security_log_pages",
  "20261208145931_crest_restore_receipts"
];
const ledger = versions => "array[" + versions.map(v => "'" + v + "'").join(", ") + "]::text[]";
const blocks = migrations.map(file => {
  const sql = readFileSync(new URL("../supabase/migrations/" + file + ".sql", import.meta.url), "utf8");
  const [version, ...parts] = file.split("_");
  const name = parts.join("_");
  const quote = "$crest_ledger_" + version + "$";
  if (sql.includes(quote) || !sql.trimEnd().endsWith(";")) throw new Error("Invalid migration: " + file);
  return sql + "\ninsert into supabase_migrations.schema_migrations(version, name, statements) values ('" +
    version + "', '" + name + "', array[" + quote + sql + quote + "]);";
});

process.stdout.write(`-- Crest 2.0 Proggressor cutover. Do not run without owner approval.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
lock table supabase_migrations.schema_migrations in share row exclusive mode;
lock table public.progress_sync in access exclusive mode;
do $preflight$
begin
  if current_user <> 'postgres' then
    raise exception 'Expected postgres migration role';
  end if;
  if (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)
      is distinct from ${ledger(baseline)} then
    raise exception 'Migration ledger does not match the reviewed hosted V1 baseline';
  end if;
  if exists (select from public.progress_sync where octet_length(payload::text)>4194304) then
    raise exception 'Existing payload exceeds the V2 constraint';
  end if;
  if (select count(*) from private.crest_app_owners) <> 1 or not exists (
    select from private.crest_app_owners o join auth.users u on u.id=o.user_id
    where u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now())
  ) then
    raise exception 'Unexpected owner configuration';
  end if;
  if not exists (select from cron.job where jobname='crest-dispatch-reminders'
      and active and position('/crest-cron-dispatch' in command)>0) then
    raise exception 'Unexpected reminder job configuration';
  end if;
end
$preflight$;

-- Fence the hosted V1 gateway at the database boundary in the same transaction.
revoke insert, update, delete, truncate, trigger on public.progress_sync from service_role;
revoke execute on function public.crest_push_progress(bigint,jsonb) from service_role;

${blocks.join("\n\n")}

do $verify$
declare role_name text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_table_privilege(role_name,'public.progress_sync','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
      or has_any_column_privilege(role_name,'public.progress_sync','INSERT,UPDATE')
      or has_function_privilege(role_name,'public.crest_push_progress(bigint,jsonb)','EXECUTE') then
      raise exception 'Legacy progress write still available to %', role_name;
    end if;
  end loop;
  if not has_function_privilege('service_role','public.crest_commit_progress(uuid,uuid,bigint,jsonb,text)','EXECUTE')
    or has_function_privilege('authenticated','public.crest_commit_progress(uuid,uuid,bigint,jsonb,text)','EXECUTE')
    or not has_table_privilege('service_role','public.crest_server_secrets','SELECT')
    or not has_table_privilege('service_role','public.push_subscriptions','SELECT')
    or not (select relrowsecurity from pg_class where oid='public.progress_sync'::regclass)
    or (select array_agg(version::text order by version) from supabase_migrations.schema_migrations)
      is distinct from ${ledger([...baseline, ...migrations.map(file => file.split("_")[0])])} then
    raise exception 'Cutover verification failed';
  end if;
end
$verify$;
notify pgrst, 'reload schema';
commit;
`);
