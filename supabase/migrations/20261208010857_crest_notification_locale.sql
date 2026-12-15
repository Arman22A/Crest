alter table public.push_subscriptions
  add column device_locale text not null default 'ru' check (device_locale in ('ru', 'en')),
  add column notification_locale text not null default 'ru' check (notification_locale in ('ru', 'en'));

create function private.crest_confirm_notification_locale() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id is not null and (tg_op = 'INSERT' or
    old.payload->'uiLanguage' is distinct from new.payload->'uiLanguage') then
    update public.push_subscriptions
    set notification_locale = case new.payload->>'uiLanguage'
      when 'en' then 'en' when 'system' then device_locale else 'ru' end
    where user_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function private.crest_confirm_notification_locale() from public, anon, authenticated;

create trigger crest_confirm_notification_locale
after insert or update of payload on public.progress_sync
for each row execute function private.crest_confirm_notification_locale();

-- New projects do not implicitly expose tables to API roles.
-- The dispatcher reads configuration and delivers, claims or retires subscriptions.
-- The compatibility gateway also registers subscriptions on behalf of the owner.
grant select on public.crest_server_secrets to service_role;
grant select, insert, update, delete on public.push_subscriptions to service_role;
