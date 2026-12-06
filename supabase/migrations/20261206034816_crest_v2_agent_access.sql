create table private.crest_agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  token_hash text not null unique check (length(token_hash) = 64),
  mode text not null check (mode in ('observe', 'confirm', 'auto')),
  scopes text[] not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create table private.crest_agent_log (
  id bigint generated always as identity primary key,
  agent_id uuid not null references private.crest_agents(id) on delete cascade,
  action text not null,
  outcome text not null,
  created_at timestamptz not null default now()
);
create table private.crest_agent_proposals (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references private.crest_agents(id) on delete cascade,
  action text not null,
  args jsonb not null,
  base_revision bigint not null check (base_revision >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'applied', 'rejected')),
  expires_at timestamptz not null default (now() + interval '30 minutes')
);
alter table private.crest_agents enable row level security;
alter table private.crest_agent_log enable row level security;
alter table private.crest_agent_proposals enable row level security;
revoke all on private.crest_agents, private.crest_agent_log, private.crest_agent_proposals from public, anon, authenticated;
create index crest_agent_owner_idx on private.crest_agents(user_id);
create index crest_agent_log_idx on private.crest_agent_log(agent_id, id desc);
create index crest_agent_proposal_idx on private.crest_agent_proposals(agent_id, status, expires_at);

create function public.crest_create_agent(p_name text, p_mode text, p_scopes text[])
returns text language plpgsql security definer set search_path = '' as $$
declare token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  if p_scopes is null or cardinality(p_scopes) not between 1 and 10
    or not (p_scopes <@ array['schedule.read','task.create','task.edit','task.move','task.delete',
      'task.complete','habit.manage','analytics.read','rest.manage']) then
    raise invalid_parameter_value;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text, 2049));
  if (select count(*) from private.crest_agents where user_id=auth.uid() and revoked_at is null) >= 20 then
    raise exception 'Agent limit reached';
  end if;
  insert into private.crest_agents(user_id,name,token_hash,mode,scopes)
  values(auth.uid(),btrim(p_name),encode(extensions.digest(token,'sha256'),'hex'),p_mode,p_scopes);
  return token;
end;
$$;

create function public.crest_agent_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.is_crest_owner() then jsonb_build_object(
    'agents', coalesce((select jsonb_agg(a order by a.created_at desc) from
      (select id,name,mode,scopes,revoked_at,created_at from private.crest_agents where user_id=auth.uid()
        order by created_at desc limit 100) a), '[]'::jsonb),
    'proposals', coalesce((select jsonb_agg(p order by p.expires_at desc) from
      (select p.id,p.action,p.args,p.status,p.expires_at,a.name from private.crest_agent_proposals p
       join private.crest_agents a on a.id=p.agent_id where a.user_id=auth.uid() and a.revoked_at is null
       and p.status in ('pending','approved') and p.expires_at>now() order by p.expires_at desc limit 50) p), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(l order by l.id desc) from
      (select l.id,l.action,l.outcome,l.created_at,a.name from private.crest_agent_log l
       join private.crest_agents a on a.id=l.agent_id where a.user_id=auth.uid() order by l.id desc limit 50) l), '[]'::jsonb)
  ) end;
$$;

create function public.crest_revoke_agent(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  update private.crest_agents set revoked_at=now() where id=p_id and user_id=auth.uid() and revoked_at is null;
  return found;
end;
$$;

create function public.crest_review_proposal(p_id uuid, p_approve boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_crest_owner() then raise insufficient_privilege; end if;
  update private.crest_agent_proposals p set status=case when p_approve then 'approved' else 'rejected' end
  from private.crest_agents a where a.id=p.agent_id and a.user_id=auth.uid() and a.revoked_at is null
    and p.id=p_id and p.status='pending' and p.expires_at>now();
  return found;
end;
$$;

create function public.crest_agent_begin(p_hash text, p_scope text, p_args jsonb, p_proposal uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a private.crest_agents%rowtype;
declare plan_id uuid;
declare payload jsonb;
declare revision bigint;
begin
  select * into a from private.crest_agents where token_hash=p_hash and revoked_at is null for update;
  if not found then return null; end if;
  if (select count(*) from private.crest_agent_log where agent_id=a.id and created_at>now()-interval '1 minute')>=60 then
    return jsonb_build_object('error','RATE_LIMITED');
  end if;
  if not (p_scope=any(a.scopes)) or (a.mode='observe' and p_scope not in ('schedule.read','analytics.read')) then
    insert into private.crest_agent_log(agent_id,action,outcome) values(a.id,p_scope,'denied');
    return jsonb_build_object('error','SCOPE_DENIED');
  end if;
  select p.payload,p.revision into payload,revision from public.progress_sync p where p.user_id=a.user_id;
  if payload is null then return jsonb_build_object('error','NO_PROGRESS'); end if;
  if a.mode='confirm' and p_scope not in ('schedule.read','analytics.read') then
    if p_proposal is null then
      delete from private.crest_agent_proposals where agent_id=a.id and expires_at<=now();
      if (select count(*) from private.crest_agent_proposals where agent_id=a.id and status in ('pending','approved'))>=25 then
        return jsonb_build_object('error','TOO_MANY_PROPOSALS');
      end if;
      insert into private.crest_agent_proposals(agent_id,action,args,base_revision)
      values(a.id,p_scope,p_args,revision) returning id into plan_id;
      insert into private.crest_agent_log(agent_id,action,outcome) values(a.id,p_scope,'pending');
      return jsonb_build_object('proposal_id',plan_id);
    end if;
    if not exists(select 1 from private.crest_agent_proposals where id=p_proposal and agent_id=a.id
      and action=p_scope and args=p_args and status='approved' and expires_at>now()) then
      return jsonb_build_object('error','APPROVAL_REQUIRED');
    end if;
    if not exists(select 1 from private.crest_agent_proposals where id=p_proposal and base_revision=revision) then
      return jsonb_build_object('error','STALE_PROPOSAL');
    end if;
  end if;
  insert into private.crest_agent_log(agent_id,action,outcome) values(a.id,p_scope,'accepted');
  return jsonb_build_object('payload',payload,'revision',revision);
end;
$$;

create function public.crest_agent_finish(p_hash text,p_scope text,p_args jsonb,p_proposal uuid,p_revision bigint,p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare a private.crest_agents%rowtype;
begin
  select * into a from private.crest_agents where token_hash=p_hash and revoked_at is null for update;
  if not found or a.mode='observe' or not (p_scope=any(a.scopes)) then return false; end if;
  if a.mode='confirm' and not exists(select 1 from private.crest_agent_proposals where id=p_proposal
    and agent_id=a.id and action=p_scope and args=p_args and base_revision=p_revision
    and status='approved' and expires_at>now()) then return false; end if;
  update public.progress_sync set payload=p_payload,revision=revision+1,updated_at=clock_timestamp()
    where user_id=a.user_id and revision=p_revision;
  if not found then return false; end if;
  if a.mode='confirm' then update private.crest_agent_proposals set status='applied' where id=p_proposal; end if;
  insert into private.crest_agent_log(agent_id,action,outcome) values(a.id,p_scope,'applied');
  return true;
end;
$$;

revoke all on function public.crest_create_agent(text,text,text[]), public.crest_agent_settings(),
  public.crest_revoke_agent(uuid), public.crest_review_proposal(uuid,boolean) from public, anon;
grant execute on function public.crest_create_agent(text,text,text[]), public.crest_agent_settings(),
  public.crest_revoke_agent(uuid), public.crest_review_proposal(uuid,boolean) to authenticated;
revoke all on function public.crest_agent_begin(text,text,jsonb,uuid),
  public.crest_agent_finish(text,text,jsonb,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.crest_agent_begin(text,text,jsonb,uuid),
  public.crest_agent_finish(text,text,jsonb,uuid,bigint,jsonb) to service_role;
