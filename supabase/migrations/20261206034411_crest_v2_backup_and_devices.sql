create or replace function private.is_crest_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.crest_app_owners o
    join auth.users u on u.id = o.user_id
    join auth.sessions s on s.user_id = u.id and s.id::text = auth.jwt()->>'session_id'
    where o.user_id = auth.uid()
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (s.not_after is null or s.not_after > now())
  );
$$;

create table private.crest_backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('daily', 'weekly', 'monthly', 'manual')),
  bucket date not null,
  created_at timestamptz not null default now(),
  payload jsonb not null
);
alter table private.crest_backups enable row level security;
revoke all on private.crest_backups from public, anon, authenticated;
create unique index crest_backups_period_idx on private.crest_backups(user_id, kind, bucket)
  where kind <> 'manual';
create index crest_backups_owner_idx on private.crest_backups(user_id, created_at desc);

create function private.crest_capture_backups()
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.crest_backups(user_id, kind, bucket, payload)
  select p.user_id, dates.kind, dates.bucket, p.payload
    from public.progress_sync p
    join private.crest_app_owners o on o.user_id = p.user_id
    cross join lateral (values
      ('daily', (now() at time zone 'UTC')::date),
      ('weekly', date_trunc('week', now() at time zone 'UTC')::date),
      ('monthly', date_trunc('month', now() at time zone 'UTC')::date)
    ) dates(kind, bucket)
  on conflict (user_id, kind, bucket) where kind <> 'manual' do nothing;
  delete from private.crest_backups
   where (kind = 'daily' and bucket <= (now() at time zone 'UTC')::date - 30)
      or (kind = 'weekly' and bucket <= date_trunc('week', now() at time zone 'UTC')::date - 84)
      or (kind = 'monthly' and bucket <= (date_trunc('month', now() at time zone 'UTC') - interval '12 months')::date);
end;
$$;
revoke all on function private.crest_capture_backups() from public, anon, authenticated;

create function public.crest_list_backups()
returns table(id bigint, kind text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id, b.kind, b.created_at from private.crest_backups b
   where private.is_crest_owner() and b.user_id = auth.uid()
   order by b.created_at desc, b.id desc limit 200;
$$;

create function public.crest_read_backup(p_id bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select b.payload from private.crest_backups b
   where private.is_crest_owner() and b.user_id = auth.uid() and b.id = p_id;
$$;

create function public.crest_create_backup()
returns bigint language plpgsql security definer set search_path = '' as $$
declare saved_id bigint;
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text, 2048));
  if (select count(*) from private.crest_backups where user_id = auth.uid() and kind = 'manual') >= 50 then
    raise exception 'Manual backup limit reached';
  end if;
  insert into private.crest_backups(user_id, kind, bucket, payload)
  select p.user_id, 'manual', current_date, p.payload from public.progress_sync p where p.user_id = auth.uid()
    returning id into saved_id;
  return saved_id;
end;
$$;

create function public.crest_delete_manual_backup(p_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  delete from private.crest_backups where user_id = auth.uid() and id = p_id and kind = 'manual';
  return found;
end;
$$;

create table private.crest_device_labels (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  label text not null check (length(label) between 1 and 80)
);
alter table private.crest_device_labels enable row level security;
revoke all on private.crest_device_labels from public, anon, authenticated;

create function public.crest_list_devices()
returns table(id uuid, label text, browser text, last_active timestamptz, current_device boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, l.label, left(s.user_agent, 300),
         coalesce(s.refreshed_at, s.updated_at, s.created_at) at time zone 'UTC',
         s.id::text = auth.jwt()->>'session_id'
    from auth.sessions s left join private.crest_device_labels l on l.session_id = s.id
   where private.is_crest_owner() and s.user_id = auth.uid()
     and (s.not_after is null or s.not_after > now())
   order by s.updated_at desc nulls last;
$$;

create function public.crest_rename_device(p_session uuid, p_label text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  if p_label is null or length(btrim(p_label)) not between 1 and 80 then return false; end if;
  insert into private.crest_device_labels(session_id, label)
  select id, btrim(p_label) from auth.sessions where user_id = auth.uid() and id = p_session
  on conflict (session_id) do update set label = excluded.label;
  return found;
end;
$$;

create function public.crest_revoke_device(p_session uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  delete from auth.sessions where user_id = auth.uid() and id = p_session
     and id::text <> (auth.jwt()->>'session_id');
  return found;
end;
$$;

revoke all on function public.crest_list_backups(), public.crest_read_backup(bigint),
  public.crest_create_backup(), public.crest_delete_manual_backup(bigint), public.crest_list_devices(),
  public.crest_rename_device(uuid, text), public.crest_revoke_device(uuid) from public, anon;
grant execute on function public.crest_list_backups(), public.crest_read_backup(bigint),
  public.crest_create_backup(), public.crest_delete_manual_backup(bigint), public.crest_list_devices(),
  public.crest_rename_device(uuid, text), public.crest_revoke_device(uuid) to authenticated;

select cron.schedule('crest-v2-backups', '15 2 * * *', $job$select private.crest_capture_backups()$job$);
