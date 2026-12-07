begin;

create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'owner@crest.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'other@crest.test', now());

insert into private.crest_app_owners (user_id)
values ('11111111-1111-4111-8111-111111111111');

insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', now(), now()),
  ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', now(), now());

insert into public.progress_sync (sync_id, user_id, payload, revision) values
  ('user:11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '{"source":"initial"}', 1),
  ('user:22222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', '{"source":"other"}', 1);
insert into private.crest_agents (user_id,name,token_hash,mode,scopes) values
 ('11111111-1111-4111-8111-111111111111','Test A',repeat('a',64),'auto',array['rest.manage']),
 ('11111111-1111-4111-8111-111111111111','Test B',repeat('b',64),'auto',array['rest.manage']);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.progress_sync'::regclass),
  'progress_sync has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.push_subscriptions'::regclass),
  'push_subscriptions has RLS enabled'
);
select has_index('public', 'progress_sync', 'progress_sync_user_id_key', 'one progress row per user is indexed uniquely');
select ok(
  not has_function_privilege('authenticated', 'public.crest_push_progress(bigint,jsonb)', 'EXECUTE'),
  'authenticated cannot call the legacy write RPC'
);
select ok(
  has_table_privilege('authenticated', 'public.progress_sync', 'SELECT')
  and not has_table_privilege('authenticated', 'public.progress_sync', 'INSERT,UPDATE'),
  'authenticated can read progress but cannot write directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.progress_sync', 'DELETE'),
  'authenticated cannot delete the cloud progress row'
);

set local role anon;
select throws_ok(
  $$select count(*) from public.progress_sync$$,
  '42501',
  null,
  'anonymous callers have no table privilege to read progress'
);
select throws_ok(
  $$select * from public.crest_push_progress(1, '{}'::jsonb)$$,
  '42501',
  null,
  'anonymous callers cannot execute progress writes'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
set local request.jwt.claims = '{"session_id":"33333333-3333-4333-8333-333333333333"}';

select results_eq(
  $$select count(*) from public.progress_sync$$,
  array[1::bigint],
  'the allowlisted owner sees only their row'
);
select throws_ok($$insert into public.progress_sync(sync_id,user_id,payload) values
  ('user:11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111','{}')$$,
  '42501', null, 'the owner cannot insert directly');
select throws_ok($$update public.progress_sync set payload='{}'$$,
  '42501', null, 'the owner cannot replace their own payload directly');
select throws_ok($$select * from public.crest_commit_progress('11111111-1111-4111-8111-111111111111',
  '33333333-3333-4333-8333-333333333333',1,'{}')$$, '42501', null, 'the owner cannot bypass Edge validation via RPC');
reset role;
set local role service_role;
select throws_ok(
  $$select public.crest_agent_finish(repeat('a',64),'rest.manage','{}',null,1,
  '{"restV2":{"a":{"start":"2026-12-30","end":"2027-01-01"},"b":{"start":"2027-01-01","end":"2027-01-02"}}}'::jsonb)$$,
  '23514', 'Active rest periods overlap', 'agent writes use the same database invariant');
select throws_ok(
  $$select * from public.crest_commit_progress('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',1,
  '{"restV2":{"a":{"start":"2026-12-30","end":"2027-01-01"},"b":{"start":"2027-01-01","end":"2027-01-02"}}}'::jsonb)$$,
  '23514', 'Active rest periods overlap', 'the final snapshot cannot contain overlapping active rest');
select results_eq(
  $$select result_status, current_revision from public.crest_commit_progress('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',1,'{"device":"phone"}'::jsonb)$$,
  $$values ('saved'::text, 2::bigint)$$,
  'the first device saves revision 2'
);
select results_eq(
  $$select result_status, current_revision from public.crest_commit_progress('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333',1,'{"device":"laptop"}'::jsonb)$$,
  $$values ('conflict'::text, 2::bigint)$$,
  'a stale second device receives a conflict instead of overwriting'
);
select is(public.crest_agent_finish(repeat('b',64),'rest.manage','{}',null,1,
  '{"restV2":{"b":{"start":"2027-01-01","end":"2027-01-02"}}}'::jsonb), false,
  'a second agent using a stale revision cannot overwrite the accepted write');
select throws_ok($$select * from public.crest_commit_progress('11111111-1111-4111-8111-111111111111',
  '55555555-5555-4555-8555-555555555555',2,'{}')$$, '42501', null, 'writer rejects a missing session');
select throws_ok($$select * from public.crest_commit_progress('22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',1,'{}')$$, '42501', null, 'writer rejects a session from another account');
select throws_ok($$select * from public.crest_commit_progress('11111111-1111-4111-8111-111111111111',
  '33333333-3333-4333-8333-333333333333',2,'[]')$$, '22023', null, 'writer rejects non-object payloads');
reset role;
set local role authenticated;
select results_eq(
  $$select payload->>'device' from public.progress_sync$$,
  array['phone'::text],
  'the stale write did not replace the stored payload'
);
select throws_ok(
  $$update public.progress_sync set user_id = '22222222-2222-4222-8222-222222222222' returning 1$$,
  '42501',
  null,
  'the owner cannot reassign row ownership'
);

select ok(public.crest_consume_rate_limit('test_notification'), 'test notification request 1 is allowed');
select ok(public.crest_consume_rate_limit('test_notification'), 'test notification request 2 is allowed');
select ok(public.crest_consume_rate_limit('test_notification'), 'test notification request 3 is allowed');
select is(public.crest_consume_rate_limit('test_notification'), false, 'test notification request 4 is rate limited');
select throws_ok(
  $$select private.consume_crest_rate_limit('test_notification', 1000, 1)$$,
  '42501',
  null,
  'authenticated callers cannot bypass fixed limits through the private helper'
);
select is(
  private.is_crest_owner(),
  true,
  'the allowlist helper recognizes only the confirmed active owner'
);
select is((select count(*) from public.crest_list_devices()), 2::bigint, 'owner can list active devices');
select ok(public.crest_revoke_device('44444444-4444-4444-8444-444444444444'), 'owner can revoke another device');
select is(public.crest_revoke_device('33333333-3333-4333-8333-333333333333'), false, 'current device is protected from revoke');
select ok(public.crest_create_backup() is not null, 'owner can save a cloud backup');
select is((select count(*) from public.crest_list_backups()), 1::bigint, 'manual backup is listed for owner');

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select results_eq(
  $$select count(*) from public.progress_sync$$,
  array[0::bigint],
  'a non-allowlisted authenticated user cannot read even their own seeded row'
);
select throws_ok(
  $$insert into public.progress_sync (sync_id, user_id, payload) values ('user:22222222-2222-4222-8222-222222222222-x', '22222222-2222-4222-8222-222222222222', '{}')$$,
  '42501',
  null,
  'a non-allowlisted user cannot create progress'
);

select * from finish();
rollback;
