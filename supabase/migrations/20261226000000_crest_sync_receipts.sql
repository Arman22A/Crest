-- One immutable receipt per accepted write. No payloads or credentials.
create table private.crest_sync_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  revision bigint not null,
  primary key (user_id, operation_id)
);
alter table private.crest_sync_receipts enable row level security;
revoke all on private.crest_sync_receipts from public, anon, authenticated;

-- Keep the original CAS and its session/owner checks for cached clients.
create function public.crest_commit_tracked(
  p_user_id uuid, p_session_id uuid, p_base_revision bigint, p_payload jsonb, p_operation_id uuid
) returns table(result_status text,current_revision bigint,server_updated_at timestamptz,server_payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare outcome record;
begin
  select * into strict outcome from public.crest_commit_progress(p_user_id,p_session_id,p_base_revision,p_payload);
  if outcome.result_status='saved' then
    insert into private.crest_sync_receipts values (p_user_id,p_operation_id,outcome.current_revision);
  end if;
  return query select outcome.result_status,outcome.current_revision,outcome.server_updated_at,outcome.server_payload;
end;
$$;
revoke all on function public.crest_commit_tracked(uuid,uuid,bigint,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.crest_commit_tracked(uuid,uuid,bigint,jsonb,uuid) to service_role;

create function public.crest_sync_receipt(p_user_id uuid,p_operation_id uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select revision from private.crest_sync_receipts where user_id=p_user_id and operation_id=p_operation_id;
$$;
revoke all on function public.crest_sync_receipt(uuid,uuid) from public, anon, authenticated;
grant execute on function public.crest_sync_receipt(uuid,uuid) to service_role;
