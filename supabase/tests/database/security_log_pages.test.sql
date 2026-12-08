begin;
create extension if not exists pgtap with schema extensions;
select plan(6);
insert into auth.users (id, email, email_confirmed_at) values
 ('11111111-1111-4111-8111-111111111117', 'audit-pages@crest.test', now()),
 ('22222222-2222-4222-8222-222222222227', 'separate-pages@crest.test', now());
insert into private.crest_app_owners(user_id) values ('11111111-1111-4111-8111-111111111117');
insert into auth.sessions (id, user_id, created_at, updated_at) values
 ('33333333-3333-4333-8333-333333333337', '11111111-1111-4111-8111-111111111117', now(), now());
insert into auth.audit_log_entries(id, payload, created_at) select
 ('10000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
 '{"actor_id":"11111111-1111-4111-8111-111111111117","action":"login","user_agent":"Windows","secret":"synthetic-private"}',
 '2026-12-07 20:00:00+00'
 from generate_series(1, 120) i;
insert into auth.audit_log_entries(id, payload, created_at) values
 ('22222222-2222-4222-8222-222222222227', '{"actor_id":"22222222-2222-4222-8222-222222222227","action":"login"}', now());
select ok(not has_function_privilege('anon', 'public.crest_security_log_page(timestamptz,uuid)', 'execute'), 'anonymous role cannot execute');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111117","session_id":"33333333-3333-4333-8333-333333333337","role":"authenticated"}';
select is((select count(*) from public.crest_security_log_page()), 51::bigint, '50 rows plus one lookahead');
select is((select id from public.crest_security_log_page() limit 1), '10000000-0000-4000-8000-000000000120'::uuid, 'equal timestamps are sorted by ID');
select is((select count(*) from public.crest_security_log_page('2026-12-07 20:00:00+00','10000000-0000-4000-8000-000000000021')), 20::bigint, 'third page contains remaining rows');
select ok((select bool_and(device = 'Windows' and not (to_jsonb(p) ? 'secret')) from public.crest_security_log_page() p), 'only owned, reduced fields');
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222227","session_id":"33333333-3333-4333-8333-333333333337","role":"authenticated"}';
select is((select count(*) from public.crest_security_log_page()), 0::bigint, 'wrong owner and session return no rows');
select * from finish();
rollback;
