-- Validate the final snapshot even when the writer is a privileged API or agent.
-- Leave historical rows untouched until their rest periods are explicitly corrected.
create function private.crest_guard_rest_overlap() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1
    from (
      select p.value->>'start' as starts_on, p.value->>'end' as ends_on,
        lag(p.value->>'end') over (order by p.value->>'start', p.key) as previous_end
      from jsonb_each(coalesce(nullif(new.payload->'restV2', 'null'::jsonb), '{}'::jsonb)) as p
      where p.value->'cancelled' is distinct from 'true'::jsonb
    ) periods
    where previous_end >= starts_on
  ) then
    raise exception using errcode = '23514', message = 'Active rest periods overlap',
      constraint = 'crest_rest_no_overlap';
  end if;
  return new;
end;
$$;
revoke all on function private.crest_guard_rest_overlap() from public, anon, authenticated;

create trigger crest_rest_write_guard
before insert or update of payload on public.progress_sync
for each row execute function private.crest_guard_rest_overlap();
