-- Run after all V2 migrations in the same disposable instance.
begin;
do $$
begin
  if (select jsonb_agg(to_jsonb(p) order by p.sync_id) from public.progress_sync p)
    is distinct from (select jsonb_agg(to_jsonb(p) order by p.sync_id) from crest_upgrade_fixture.progress p) then
    raise exception 'Progress rows, timestamps, or revisions changed during upgrade';
  end if;
  if (select jsonb_agg(to_jsonb(p) - array['device_locale','notification_locale'] order by p.id) from public.push_subscriptions p)
    is distinct from (select jsonb_agg(to_jsonb(p) order by p.id) from crest_upgrade_fixture.push p) then
    raise exception 'Reminder records changed during upgrade';
  end if;
  if (select jsonb_agg(to_jsonb(p) order by p.sync_code) from private.progress_sync_backup_20260714 p)
    is distinct from (select jsonb_agg(to_jsonb(p) order by p.sync_code) from crest_upgrade_fixture.history p)
    or (select jsonb_agg(to_jsonb(u) order by u.id) from auth.users u)
    is distinct from (select jsonb_agg(to_jsonb(u) order by u.id) from crest_upgrade_fixture.users u) then
    raise exception 'Historical progress or Auth rows changed during upgrade';
  end if;
  if has_function_privilege('authenticated','public.crest_push_progress(bigint,jsonb)','execute')
    or not has_function_privilege('service_role','public.crest_commit_progress(uuid,uuid,bigint,jsonb,text)','execute')
    or not exists(select 1 from cron.job where jobname='crest-dispatch-reminders' and command like '%/crest-cron-dispatch%') then
    raise exception 'Wrong RPC privileges or missing scheduled dispatch';
  end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","session_id":"33333333-3333-4333-8333-333333333333"}',true);
set local role authenticated;
do $$
begin
  if not public.crest_is_owner() or (select revision from public.progress_sync) <> 42
    or (select count(*) from public.progress_sync) <> 1 then
    raise exception 'Existing user session or RLS stopped working';
  end if;
end $$;
set local role service_role;
do $$
begin
  if (select result_status from public.crest_commit_progress(
    '11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',42,
    (select payload || '{"schemaVersion":35}'::jsonb from public.progress_sync where user_id is not null)
  )) is distinct from 'saved' then
    raise exception 'Guarded first V2 write failed';
  end if;
  if (select result_status from public.crest_commit_progress(
    '11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',42,'{}'::jsonb
  )) is distinct from 'conflict' then
    raise exception 'Lost optimistic concurrency after upgrade';
  end if;
end $$;
reset role;
rollback;
