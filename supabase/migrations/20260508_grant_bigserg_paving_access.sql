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
    or lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'pa@teroberts.com',
      'paving@teroberts.com',
      'bigserg1188@gmail.com'
    );
$$;

revoke all on function private.is_paving_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_paving_admin() to authenticated;
