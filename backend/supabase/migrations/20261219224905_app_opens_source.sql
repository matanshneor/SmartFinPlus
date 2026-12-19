-- Where each open came from (Matan, 20.12.2026): the first Railway address
-- (`old_address`), the site's own address (`site`) or the phone app (`app`).
-- The server says which (`_open_source` in backend/app.py). Rows from before
-- this have no source: null, "not known".

alter table public.app_opens add column if not exists source text
  check (source in ('old_address', 'site', 'app'));

-- One function, not two: with a second one beside it a call with no argument
-- would be ambiguous. The default keeps the server's old call working until
-- the new version is up.
drop function if exists public.log_app_open();
create or replace function public.log_app_open(p_source text default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_source text := case when p_source in ('old_address', 'site', 'app') then p_source end;
begin
  if auth.uid() is null then return; end if;
  -- Don't record again if the same user was recorded from the same place in
  -- the last 5 minutes. From another place is another open: the old address's
  -- screen, then the app.
  if exists (select 1 from public.app_opens
             where user_id = auth.uid() and opened_at > now() - interval '5 minutes'
               and source is not distinct from v_source) then
    return;
  end if;
  insert into public.app_opens (user_id, source) values (auth.uid(), v_source);
  -- Clean up records older than 90 days
  delete from public.app_opens where opened_at < now() - interval '90 days';
end;
$$;
revoke execute on function public.log_app_open(text) from public, anon;
grant execute on function public.log_app_open(text) to authenticated;

-- For the owner only, like the other admin_* functions: per family, how many
-- opens from each place since `p_since`, and when the last one was.
create or replace function public.admin_family_entries_by_source(p_since timestamptz)
returns table(family_name text, old_address bigint, site bigint, app bigint, not_known bigint, last_open timestamptz)
language sql
security definer
set search_path to ''
as $$
  select coalesce(f.name, 'ללא משפחה')::text,
         count(*) filter (where o.source = 'old_address'),
         count(*) filter (where o.source = 'site'),
         count(*) filter (where o.source = 'app'),
         count(*) filter (where o.source is null),
         max(o.opened_at)
  from public.app_opens o
  left join public.profiles p on p.id = o.user_id
  left join public.families f on f.id = p.family_id
  where o.opened_at > p_since
  group by f.id, f.name
  order by 6 desc;
$$;
revoke execute on function public.admin_family_entries_by_source(timestamptz) from public, anon, authenticated;
