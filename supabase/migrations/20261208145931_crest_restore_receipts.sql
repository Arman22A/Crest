-- JSONB text adds separators and whitespace compared with the compact 3 MiB Edge input.
alter table public.progress_sync drop constraint progress_sync_payload_size_check;
alter table public.progress_sync add constraint progress_sync_payload_size_check
  check (octet_length(payload::text) <= 4194304);

create table private.crest_restore_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  status text not null check (status in ('applied', 'rejected', 'cancelled')),
  applied_revision bigint,
  backup_id bigint,
  created_at timestamptz not null default now(),
  primary key(user_id, operation_id)
);
alter table private.crest_restore_receipts enable row level security;
revoke all on private.crest_restore_receipts from public, anon, authenticated;

-- Serialize the decision with ordinary progress writes; backup, revision and receipt commit together.
create function public.crest_restore_progress(
  p_user_id uuid, p_session_id uuid, p_operation_id uuid, p_action text,
  p_base_revision bigint default null, p_payload jsonb default null
) returns table(status text, applied_revision bigint, backup_id bigint,
  revision bigint, updated_at timestamptz, payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare
  current_row public.progress_sync%rowtype;
  receipt private.crest_restore_receipts%rowtype;
  safety_id bigint;
begin
  select * into current_row from public.progress_sync p where p.user_id = p_user_id for update;
  if not found or not exists (
    select 1 from private.crest_app_owners o
    join auth.users u on u.id = o.user_id
    join auth.sessions s on s.user_id = u.id and s.id = p_session_id
    where u.id = p_user_id and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now()) and (s.not_after is null or s.not_after > now())
  ) then raise insufficient_privilege; end if;
  if p_operation_id is null or p_action not in ('restore','restore_status','restore_cancel') then
    raise invalid_parameter_value;
  end if;
  select * into receipt from private.crest_restore_receipts r
    where r.user_id = p_user_id and r.operation_id = p_operation_id;
  if not found and p_action <> 'restore_status' then
    if p_action = 'restore_cancel' then
      insert into private.crest_restore_receipts(user_id,operation_id,status)
        values(p_user_id,p_operation_id,'cancelled') returning * into receipt;
    elsif p_base_revision is distinct from current_row.revision then
      insert into private.crest_restore_receipts(user_id,operation_id,status)
        values(p_user_id,p_operation_id,'rejected') returning * into receipt;
    else
      if jsonb_typeof(p_payload) is distinct from 'object' then raise invalid_parameter_value; end if;
      if (select count(*) from private.crest_backups b where b.user_id = p_user_id and b.kind = 'manual') >= 50 then
        insert into private.crest_restore_receipts(user_id,operation_id,status)
          values(p_user_id,p_operation_id,'rejected') returning * into receipt;
      else
        insert into private.crest_backups(user_id,kind,bucket,payload)
          values(p_user_id,'manual',(now() at time zone 'UTC')::date,current_row.payload) returning id into safety_id;
        update public.progress_sync p set payload = p_payload, revision = p.revision + 1, updated_at = clock_timestamp()
          where p.user_id = p_user_id returning * into current_row;
        insert into private.crest_restore_receipts(user_id,operation_id,status,applied_revision,backup_id)
          values(p_user_id,p_operation_id,'applied',current_row.revision,safety_id) returning * into receipt;
      end if;
    end if;
  end if;
  return query select coalesce(receipt.status,'unknown'),receipt.applied_revision,receipt.backup_id,
    current_row.revision,current_row.updated_at,
    case when receipt.status = 'applied' then current_row.payload else null end;
end;
$$;
revoke all on function public.crest_restore_progress(uuid,uuid,uuid,text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.crest_restore_progress(uuid,uuid,uuid,text,bigint,jsonb) to service_role;

-- Share the same account row lock so manual requests cannot race the restore quota.
create or replace function public.crest_create_backup() returns bigint
language plpgsql security definer set search_path = '' as $$
declare saved public.progress_sync%rowtype;
declare backup bigint;
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  select * into saved from public.progress_sync p where p.user_id = auth.uid() for update;
  if not found then return null; end if;
  if (select count(*) from private.crest_backups b where b.user_id = auth.uid() and b.kind = 'manual') >= 50 then
    raise exception 'Manual backup limit reached';
  end if;
  insert into private.crest_backups(user_id,kind,bucket,payload)
    values(auth.uid(),'manual',(now() at time zone 'UTC')::date,saved.payload) returning id into backup;
  return backup;
end;
$$;
