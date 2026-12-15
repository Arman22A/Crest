-- Run only in a disposable PostgreSQL instance after the three V1 baseline files.
create schema crest_upgrade_fixture;

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'upgrade@crest.test', now());
insert into auth.sessions (id,user_id,created_at,updated_at) values
  ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111',now(),now());
insert into private.crest_app_owners(user_id) values ('11111111-1111-4111-8111-111111111111');
insert into public.progress_sync(sync_id,user_id,payload,revision,updated_at) values
  ('user:11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111',
   '{"schemaVersion":34,"theme":"dark","calendarData":{"tasks":{"dayPlans":{"2026-11-03":{"tasks":[{"id":"v1","title":"Old task","type":"work"}]}},"entries":{"2026-11-03":{"tasks":{"v1":true}}}}},"contentStudio":{"items":[]},"goals":[]}',42,'2026-11-03Z'),
  ('test-legacy',null,'{"dayPlans":{"2026-11-04":{"tasks":[{"id":"v0","title":"Legacy","type":"work"}]}}}',9,'2026-11-04Z');
insert into public.push_subscriptions(sync_id,user_id,endpoint,subscription,timezone,morning_time,privacy_mode) values
  ('user:11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111',
   'https://example.invalid/crest-upgrade','{}','Asia/Tokyo','07:45','detailed');
insert into private.progress_sync_backup_20260714(sync_code,payload,updated_at)
  values ('synthetic-code','{"dayPlans":{}}','2026-07-14Z');
select cron.schedule('crest-dispatch-reminders','* * * * *',$job$select '/crest-cron-dispatch'$job$);
create table crest_upgrade_fixture.progress as table public.progress_sync;
create table crest_upgrade_fixture.push as table public.push_subscriptions;
create table crest_upgrade_fixture.history as table private.progress_sync_backup_20260714;
create table crest_upgrade_fixture.users as table auth.users;
