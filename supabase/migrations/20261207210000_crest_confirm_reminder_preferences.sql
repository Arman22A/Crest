-- Keep delivery settings in step with the confirmed revision, not an unacknowledged client draft.
create function private.crest_confirm_reminder_preferences() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id is not null and (
    tg_op = 'INSERT' or
    old.payload->'reminderTimezone' is distinct from new.payload->'reminderTimezone' or
    old.payload->'reminderMorning' is distinct from new.payload->'reminderMorning' or
    old.payload->'reminderEvening' is distinct from new.payload->'reminderEvening' or
    old.payload->'notificationPrivacy' is distinct from new.payload->'notificationPrivacy'
  ) then
    update public.push_subscriptions
    set timezone = coalesce(new.payload->>'reminderTimezone', timezone),
        morning_time = coalesce((new.payload->>'reminderMorning')::time, morning_time),
        evening_time = coalesce((new.payload->>'reminderEvening')::time, evening_time),
        privacy_mode = coalesce(new.payload->>'notificationPrivacy', privacy_mode),
        updated_at = clock_timestamp()
    where user_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function private.crest_confirm_reminder_preferences() from public, anon, authenticated;

create trigger crest_confirm_reminder_preferences
after insert or update of payload on public.progress_sync
for each row execute function private.crest_confirm_reminder_preferences();
