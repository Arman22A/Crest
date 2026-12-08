begin;
create extension if not exists pgtap with schema extensions;
select plan(12);
insert into auth.users(id,email,email_confirmed_at)
values ('11111111-1111-4111-8111-111111111108','restore-stage10@example.test',now());
insert into private.crest_app_owners(user_id) values ('11111111-1111-4111-8111-111111111108');
insert into auth.sessions(id,user_id,created_at,updated_at)
values ('22222222-2222-4222-8222-222222222208','11111111-1111-4111-8111-111111111108',now(),now());
insert into public.progress_sync(sync_id,user_id,payload,revision)
values ('user:11111111-1111-4111-8111-111111111108','11111111-1111-4111-8111-111111111108','{"calendarData":{},"theme":"dark"}',1);
select ok(not has_function_privilege('authenticated','public.crest_restore_progress(uuid,uuid,uuid,text,bigint,jsonb)','execute'), 'no direct authenticated writes');
create function pg_temp.restore(a text, n int default 1, rev bigint default 1)
returns table(status text, applied_revision bigint, backup_id bigint, revision bigint, updated_at timestamptz, payload jsonb)
language sql as $$
 select * from public.crest_restore_progress('11111111-1111-4111-8111-111111111108','22222222-2222-4222-8222-222222222208',
  ('33333333-3333-4333-8333-' || lpad(n::text,12,'0'))::uuid,a,rev,'{"calendarData":{},"theme":"light"}')
$$;
select is((select status from pg_temp.restore('restore_status')), 'unknown', 'no fabricated receipt');
select is((select status from pg_temp.restore('restore')), 'applied', 'restore applied');
select is((select revision from pg_temp.restore('restore')), 2::bigint, 'retry does not advance revision');
select is((select count(*) from private.crest_backups where user_id='11111111-1111-4111-8111-111111111108'), 1::bigint, 'one safety backup');
select is((select payload->>'theme' from private.crest_backups where user_id='11111111-1111-4111-8111-111111111108'), 'dark', 'backup is pre-restore snapshot');
select is((select status from pg_temp.restore('restore_cancel')), 'applied', 'already applied cannot be cancelled');
select is((select status from pg_temp.restore('restore',2)), 'rejected', 'stale revision is durable rejection');
select is((select status from pg_temp.restore('restore',2,2)), 'rejected', 'same rejected operation cannot apply');
select is((select status from pg_temp.restore('restore_cancel',3)), 'cancelled', 'missing request cancelled with a server receipt');
select is((select status from pg_temp.restore('restore',3,2)), 'cancelled', 'late request cannot apply after cancellation');
delete from auth.sessions where id='22222222-2222-4222-8222-222222222208';
select throws_ok($$ select * from pg_temp.restore('restore_status') $$, '42501', null, 'revoked session cannot read receipt');
select * from finish();
rollback;
