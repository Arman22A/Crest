begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
 ('11111111-1111-4111-8111-111111111119', 'localization@crest.test'),
 ('22222222-2222-4222-8222-222222222229', 'separate@crest.test');
insert into public.progress_sync (sync_id, user_id, payload) values
 ('user:11111111-1111-4111-8111-111111111119', '11111111-1111-4111-8111-111111111119', '{}'),
 ('user:22222222-2222-4222-8222-222222222229', '22222222-2222-4222-8222-222222222229', '{}');
insert into public.push_subscriptions (sync_id, user_id, endpoint, subscription, device_locale) values
 ('user:11111111-1111-4111-8111-111111111119', '11111111-1111-4111-8111-111111111119', 'https://push.example.test/a', '{}', 'en'),
 ('user:11111111-1111-4111-8111-111111111119', '11111111-1111-4111-8111-111111111119', 'https://push.example.test/b', '{}', 'ru'),
 ('user:22222222-2222-4222-8222-222222222229', '22222222-2222-4222-8222-222222222229', 'https://push.example.test/c', '{}', 'en');

select is((select array_agg(notification_locale order by endpoint) from public.push_subscriptions where endpoint like 'https://push.example.test/%'),
 array['ru','ru','ru'], 'old devices default to Russian');
update public.progress_sync set payload = '{"uiLanguage":"en"}' where user_id = '11111111-1111-4111-8111-111111111119';
select is((select array_agg(notification_locale order by endpoint) from public.push_subscriptions where endpoint like 'https://push.example.test/%'),
 array['en','en','ru'], 'confirmed English applies to both owned endpoints only');
update public.progress_sync set payload = '{"uiLanguage":"system"}' where user_id = '11111111-1111-4111-8111-111111111119';
select is((select array_agg(notification_locale order by endpoint) from public.push_subscriptions where endpoint like 'https://push.example.test/%'),
 array['en','ru','ru'], 'device mode uses each registered device locale');
update public.progress_sync set payload = '{}' where user_id = '11111111-1111-4111-8111-111111111119';
select is((select array_agg(notification_locale order by endpoint) from public.push_subscriptions where endpoint like 'https://push.example.test/%'),
 array['ru','ru','ru'], 'restoring an old progress snapshot restores the Russian default');
select throws_ok($$update public.push_subscriptions set device_locale = 'none' where endpoint = 'https://push.example.test/a'$$,
 '23514', null, 'invalid device locale cannot be stored');
select * from finish();
rollback;
