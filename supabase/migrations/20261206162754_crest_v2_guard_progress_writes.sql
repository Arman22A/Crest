revoke insert, update, delete on public.progress_sync from public, anon, authenticated;
drop policy if exists progress_sync_owner_insert on public.progress_sync;
drop policy if exists progress_sync_owner_update on public.progress_sync;
revoke execute on function public.crest_push_progress(bigint, jsonb) from public, anon, authenticated;
grant select on public.progress_sync to service_role;

create function public.crest_is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_crest_owner();
$$;
revoke all on function public.crest_is_owner() from public, anon;
grant execute on function public.crest_is_owner() to authenticated;

create table private.crest_legacy_progress_claims (
  sync_id text primary key references public.progress_sync(sync_id),
  claimed_at timestamptz not null default now()
);
revoke all on private.crest_legacy_progress_claims from public, anon, authenticated;

-- Only validated Edge requests can enter this transaction. Auth ownership is checked again here.
create function public.crest_commit_progress(
  p_user_id uuid, p_session_id uuid, p_base_revision bigint, p_payload jsonb, p_legacy_sync_id text default null
)
returns table(result_status text,current_revision bigint,server_updated_at timestamptz,server_payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare saved public.progress_sync%rowtype;
begin
  if not exists (
    select 1 from private.crest_app_owners o
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.user_id=u.id and s.id=p_session_id
    where u.id=p_user_id and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now()) and (s.not_after is null or s.not_after>now())
  ) then raise insufficient_privilege; end if;
  if p_base_revision is null or p_base_revision < 0 or jsonb_typeof(p_payload) is distinct from 'object' then
    raise invalid_parameter_value;
  end if;
  if p_legacy_sync_id is not null then
    perform 1 from public.progress_sync where sync_id=p_legacy_sync_id and user_id is null for update;
    if not found then raise invalid_parameter_value; end if;
    if exists (select 1 from private.crest_legacy_progress_claims where sync_id=p_legacy_sync_id) then
      select * into saved from public.progress_sync where user_id=p_user_id;
      return query select 'legacy_claimed'::text,coalesce(saved.revision,0),saved.updated_at,saved.payload;
      return;
    end if;
  end if;
  if p_base_revision=0 then
    insert into public.progress_sync(sync_id,user_id,payload,revision,updated_at)
    values ('user:' || p_user_id::text,p_user_id,p_payload,1,clock_timestamp())
    on conflict do nothing returning * into saved;
  else
    update public.progress_sync set payload=p_payload,revision=revision+1,updated_at=clock_timestamp()
    where user_id=p_user_id and revision=p_base_revision returning * into saved;
  end if;
  if found then
    if p_legacy_sync_id is not null then
      insert into private.crest_legacy_progress_claims(sync_id) values (p_legacy_sync_id);
      update public.push_subscriptions set sync_id=saved.sync_id,user_id=p_user_id,updated_at=saved.updated_at
      where sync_id=p_legacy_sync_id and user_id is null;
    end if;
    return query select 'saved'::text,saved.revision,saved.updated_at,saved.payload;
  else
    select * into saved from public.progress_sync where user_id=p_user_id;
    return query select 'conflict'::text,coalesce(saved.revision,0),saved.updated_at,saved.payload;
  end if;
end;
$$;
revoke all on function public.crest_commit_progress(uuid,uuid,bigint,jsonb,text) from public, anon, authenticated;
grant execute on function public.crest_commit_progress(uuid,uuid,bigint,jsonb,text) to service_role;
