-- A personal project is private in the database too, not only in the server's
-- code (review of 22.12.2026, approved by Matan).
--
-- Until now every member of the family could read another member's personal
-- project through RLS, and the app hid it with a filter
-- (`_filter_hidden_personal_projects`, `projects_from_rows`). One query that
-- forgot the filter would have shown it.
--
-- RESTRICTIVE: added on top of the family policies with AND. It can only hide,
-- never open. The page functions (`get_home_page` and the others) are SECURITY
-- DEFINER, so they are not affected and keep relying on the server's filter.
--
-- Deploy the server's code first: it calls the two functions below, and works
-- as before while they don't exist.

create policy projects_personal_is_private on public.projects
    as restrictive for all to public
    using (owner_id is null or owner_id = (select auth.uid()))
    with check (owner_id is null or owner_id = (select auth.uid()));

-- `projects` inside a policy is read with the reader's own rights, so this
-- list already holds only what they may see.
create policy project_categories_personal_is_private on public.project_categories
    as restrictive for all to public
    using (project_id in (select id from public.projects))
    with check (project_id in (select id from public.projects));

create policy transactions_personal_is_private on public.transactions
    as restrictive for all to public
    using (project_id is null or project_id in (select id from public.projects))
    with check (project_id is null or project_id in (select id from public.projects));

-- The recurring engine keeps one "next charge" date for the whole family. A
-- member who can't see every series must know not to set it too late. Yes or
-- no only: not whose, not what.
create or replace function public.has_hidden_recurring(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
    select exists (
        select 1
        from public.transactions t
        join public.projects p on p.id = t.project_id
        where t.family_id = p_family_id
          and p_family_id = public.get_my_family_id()
          and t.is_recurring
          and p.owner_id is not null
          and p.owner_id <> auth.uid()
    );
$$;

-- "Reset the whole family" deletes everyone's transactions, as it always did,
-- those in personal projects included. The manager only, checked here too.
create or replace function public.reset_family_transactions(p_family_id uuid)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
    v_deleted integer;
begin
    if not exists (select 1 from public.families
                    where id = p_family_id
                      and id = public.get_my_family_id()
                      and manager_id = auth.uid()) then
        raise exception 'only the family manager can reset it';
    end if;
    delete from public.transactions where family_id = p_family_id;
    get diagnostics v_deleted = row_count;
    return v_deleted;
end;
$$;

revoke all on function public.has_hidden_recurring(uuid) from public, anon;
revoke all on function public.reset_family_transactions(uuid) from public, anon;
grant execute on function public.has_hidden_recurring(uuid) to authenticated;
grant execute on function public.reset_family_transactions(uuid) to authenticated;
