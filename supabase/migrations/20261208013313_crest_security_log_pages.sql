create function public.crest_security_log_page(p_before_time timestamptz default null, p_before_id uuid default null)
returns table(id uuid, action text, created_at timestamptz, device text)
language sql stable security definer set search_path = '' as $$
  select l.id, case when l.payload->>'action' = 'login'
    and coalesce(l.payload->'traits'->>'provider', l.payload->'metadata'->>'provider',
      l.payload->>'provider') = 'passkey' then 'passkey_login'
    else l.payload->>'action' end, l.created_at,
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
  cross join lateral (select coalesce(l.payload->>'user_agent', l.payload->'traits'->>'user_agent',
    l.payload->'metadata'->>'user_agent') as agent) data
  where (select private.is_crest_owner())
    and coalesce(l.payload->>'actor_id', l.payload->>'user_id') = (select auth.uid())::text
    and l.created_at is not null
    and l.payload->>'action' in ('login', 'logout', 'user_updated_password', 'user_recovery_requested',
      'passkey_login', 'passkey_registered', 'passkey_deleted')
    and ((p_before_time is null and p_before_id is null) or (l.created_at, l.id) < (p_before_time, p_before_id))
  order by l.created_at desc, l.id desc
  limit 51;
$$;
revoke all on function public.crest_security_log_page(timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.crest_security_log_page(timestamptz, uuid) to authenticated;
