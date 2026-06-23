create schema if not exists private;

create or replace function private.is_paving_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select
    exists (
      select 1
      from public.pm_admins as a
      where a.user_id = auth.uid()
    )
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'pa@teroberts.com';
$$;

revoke all on function private.is_paving_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_paving_admin() to authenticated;

alter policy "paving_jobs_delete_admin_only"
on public.paving_jobs
to authenticated
using ((select private.is_paving_admin()));

alter policy "paving_jobs_insert_admin_only"
on public.paving_jobs
to authenticated
with check ((select private.is_paving_admin()));

alter policy "paving_jobs_update_admin_only"
on public.paving_jobs
to authenticated
using ((select private.is_paving_admin()))
with check ((select private.is_paving_admin()));

alter policy "paving_logs_admin_only"
on public.paving_logs
to authenticated
using ((select private.is_paving_admin()))
with check ((select private.is_paving_admin()));
