create table private.crest_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  backup_enabled boolean not null default true,
  backup_frequency text not null default 'all' check (backup_frequency in ('all','daily','weekly','monthly')),
  api_enabled boolean not null default true,
  mcp_enabled boolean not null default true
);
alter table private.crest_preferences enable row level security;
revoke all on private.crest_preferences from public, anon, authenticated;

create function public.crest_read_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.is_crest_owner() then jsonb_build_object(
    'backup_enabled',coalesce(p.backup_enabled,true),'backup_frequency',coalesce(p.backup_frequency,'all'),
    'api_enabled',coalesce(p.api_enabled,true),'mcp_enabled',coalesce(p.mcp_enabled,true)) end
  from (select auth.uid() as user_id) owner left join private.crest_preferences p using (user_id);
$$;

create function public.crest_update_settings(p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' or p_patch = '{}'::jsonb then raise invalid_parameter_value; end if;
  if exists (select 1 from jsonb_each(p_patch) e where not coalesce(case e.key
    when 'backup_frequency' then e.value #>> '{}' in ('all','daily','weekly','monthly')
    when 'backup_enabled' then jsonb_typeof(e.value) = 'boolean'
    when 'api_enabled' then jsonb_typeof(e.value) = 'boolean'
    when 'mcp_enabled' then jsonb_typeof(e.value) = 'boolean'
    else false end,false)) then raise invalid_parameter_value; end if;

  insert into private.crest_preferences(user_id) values(auth.uid()) on conflict do nothing;
  update private.crest_preferences set
    backup_enabled=coalesce((p_patch->>'backup_enabled')::boolean,backup_enabled),
    backup_frequency=coalesce(p_patch->>'backup_frequency',backup_frequency),
    api_enabled=coalesce((p_patch->>'api_enabled')::boolean,api_enabled),
    mcp_enabled=coalesce((p_patch->>'mcp_enabled')::boolean,mcp_enabled)
    where user_id=auth.uid();
  return public.crest_read_settings();
end;
$$;

create or replace function private.crest_capture_backups()
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.crest_backups(user_id, kind, bucket, payload)
  select p.user_id, dates.kind, dates.bucket, p.payload
    from public.progress_sync p
    join private.crest_app_owners o on o.user_id = p.user_id
    left join private.crest_preferences pref on pref.user_id = p.user_id
    cross join lateral (values
      ('daily', (now() at time zone 'UTC')::date),
      ('weekly', date_trunc('week', now() at time zone 'UTC')::date),
      ('monthly', date_trunc('month', now() at time zone 'UTC')::date)
    ) dates(kind, bucket)
  where coalesce(pref.backup_enabled,true)
    and coalesce(pref.backup_frequency,'all') in ('all',dates.kind)
  on conflict (user_id, kind, bucket) where kind <> 'manual' do nothing;
  delete from private.crest_backups
   where (kind = 'daily' and bucket <= (now() at time zone 'UTC')::date - 30)
      or (kind = 'weekly' and bucket <= date_trunc('week', now() at time zone 'UTC')::date - 84)
      or (kind = 'monthly' and bucket <= (date_trunc('month', now() at time zone 'UTC') - interval '12 months')::date);
end;
$$;

create function public.crest_list_backups_with_size()
returns table(id bigint, kind text, created_at timestamptz, size_bytes integer)
language sql stable security definer set search_path = '' as $$
  select b.id,b.kind,b.created_at,octet_length(b.payload::text) from private.crest_backups b
   where private.is_crest_owner() and b.user_id=auth.uid()
   order by b.created_at desc,b.id desc limit 200;
$$;

create function public.crest_security_log()
returns table(action text, created_at timestamptz, device text)
language sql stable security definer set search_path = '' as $$
  select case when l.payload->>'action'='login'
    and coalesce(l.payload->'traits'->>'provider',l.payload->>'provider')='passkey' then 'passkey_login'
    else l.payload->>'action' end,l.created_at,
    case
      when data.agent ilike '%iPhone%' then 'iPhone'
      when data.agent ilike '%iPad%' then 'iPad'
      when data.agent ilike '%Windows%' then 'Windows'
      when data.agent ilike '%Macintosh%' then 'macOS'
      when data.agent ilike '%Android%' then 'Android'
      when data.agent ilike '%Linux%' then 'Linux'
      else null
    end
    from auth.audit_log_entries l
    cross join lateral (select coalesce(l.payload->>'user_agent',l.payload->'traits'->>'user_agent',
      l.payload->'metadata'->>'user_agent') as agent) data
   where private.is_crest_owner()
     and coalesce(l.payload->>'actor_id',l.payload->>'user_id')=auth.uid()::text
     and l.payload->>'action' in ('login','logout','user_updated_password','user_recovery_requested',
       'passkey_login','passkey_registered','passkey_deleted')
   order by l.created_at desc limit 100;
$$;

alter table private.crest_agents add column transport text not null default 'both'
  check (transport in ('api','mcp','both'));

create function private.crest_validate_connection(p_name text, p_mode text, p_scopes text[], p_transport text)
returns void language plpgsql stable set search_path = '' as $$
begin
  if p_name is null or length(btrim(p_name)) not between 1 and 80
      or p_mode is null or p_mode not in ('observe','confirm','auto')
      or p_transport is null or p_transport not in ('api','mcp','both')
      or p_scopes is null or cardinality(p_scopes) not between 1 and 9
      or not (p_scopes <@ array['schedule.read','analytics.read','task.create','task.edit','task.move',
        'task.delete','task.complete','habit.manage','rest.manage'])
      or (p_mode='observe' and not (p_scopes <@ array['schedule.read','analytics.read'])) then
    raise invalid_parameter_value;
  end if;
end;
$$;
revoke all on function private.crest_validate_connection(text,text,text[],text) from public, anon, authenticated;

create function public.crest_create_agent_connection(p_name text,p_mode text,p_scopes text[],p_transport text)
returns text language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  perform private.crest_validate_connection(p_name,p_mode,p_scopes,p_transport);
  token := public.crest_create_agent(p_name,p_mode,p_scopes);
  update private.crest_agents set transport=p_transport
    where user_id=auth.uid() and token_hash=encode(extensions.digest(token,'sha256'),'hex');
  return token;
end;
$$;

create function public.crest_update_agent(p_id uuid,p_name text,p_mode text,p_scopes text[],p_transport text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  perform private.crest_validate_connection(p_name,p_mode,p_scopes,p_transport);
  update private.crest_agents set name=btrim(p_name),mode=p_mode,scopes=p_scopes,transport=p_transport
    where id=p_id and user_id=auth.uid() and revoked_at is null;
  if not found then return false; end if;
  update private.crest_agent_proposals set status='rejected'
    where agent_id=p_id and status in ('pending','approved');
  insert into private.crest_agent_log(agent_id,action,outcome) values(p_id,'connection.update','applied');
  return true;
end;
$$;

create or replace function public.crest_agent_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.is_crest_owner() then jsonb_build_object(
    'agents', coalesce((select jsonb_agg(a order by a.created_at desc) from
      (select id,name,mode,scopes,transport,revoked_at,created_at from private.crest_agents where user_id=auth.uid()
        order by created_at desc limit 100) a), '[]'::jsonb),
    'proposals', coalesce((select jsonb_agg(p order by p.expires_at desc) from
      (select p.id,p.action,p.args,p.status,p.expires_at,a.name from private.crest_agent_proposals p
       join private.crest_agents a on a.id=p.agent_id where a.user_id=auth.uid() and a.revoked_at is null
       and p.status in ('pending','approved') and p.expires_at>now() order by p.expires_at desc limit 50) p), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(l order by l.id desc) from
      (select l.id,l.action,l.outcome,l.created_at,a.name from private.crest_agent_log l
       join private.crest_agents a on a.id=l.agent_id where a.user_id=auth.uid() order by l.id desc limit 100) l), '[]'::jsonb)
  ) end;
$$;

create function private.crest_agent_transport_allowed(p_hash text,p_transport text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from private.crest_agents a
    left join private.crest_preferences p on p.user_id=a.user_id
    where a.token_hash=p_hash and a.revoked_at is null and a.transport in (p_transport,'both')
    and case p_transport when 'api' then coalesce(p.api_enabled,true) when 'mcp' then coalesce(p.mcp_enabled,true)
      else false end);
$$;
revoke all on function private.crest_agent_transport_allowed(text,text) from public, anon, authenticated;

create function public.crest_agent_transport_allowed(p_hash text,p_transport text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.crest_agent_transport_allowed(p_hash,p_transport);
$$;

create function public.crest_agent_begin_transport(
  p_hash text,p_scope text,p_args jsonb,p_proposal uuid,p_transport text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.crest_agents where token_hash=p_hash for update;
  if not private.crest_agent_transport_allowed(p_hash,p_transport) then return null; end if;
  return public.crest_agent_begin(p_hash,p_scope,p_args,p_proposal);
end;
$$;

create function public.crest_agent_finish_transport(
  p_hash text,p_scope text,p_args jsonb,p_proposal uuid,p_revision bigint,p_payload jsonb,p_transport text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.crest_agents where token_hash=p_hash for update;
  if not private.crest_agent_transport_allowed(p_hash,p_transport) then return false; end if;
  return public.crest_agent_finish(p_hash,p_scope,p_args,p_proposal,p_revision,p_payload);
end;
$$;

revoke all on function public.crest_read_settings(), public.crest_update_settings(jsonb),
  public.crest_list_backups_with_size(), public.crest_security_log(),
  public.crest_create_agent_connection(text,text,text[],text), public.crest_update_agent(uuid,text,text,text[],text) from public, anon;
grant execute on function public.crest_read_settings(), public.crest_update_settings(jsonb),
  public.crest_list_backups_with_size(), public.crest_security_log(),
  public.crest_create_agent_connection(text,text,text[],text), public.crest_update_agent(uuid,text,text,text[],text) to authenticated;

revoke all on function public.crest_agent_transport_allowed(text,text),
  public.crest_agent_begin_transport(text,text,jsonb,uuid,text),
  public.crest_agent_finish_transport(text,text,jsonb,uuid,bigint,jsonb,text) from public, anon, authenticated;
grant execute on function public.crest_agent_transport_allowed(text,text),
  public.crest_agent_begin_transport(text,text,jsonb,uuid,text),
  public.crest_agent_finish_transport(text,text,jsonb,uuid,bigint,jsonb,text) to service_role;
