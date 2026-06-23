create schema if not exists private;

create or replace function private.can_manage_project_photo_covers()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select
    exists (
      select 1
      from public.pm_admins as pma
      where pma.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.photo_users as pu
      where pu.user_id = auth.uid()
    );
$$;

revoke all on function private.can_manage_project_photo_covers() from public;
grant usage on schema private to authenticated;
grant execute on function private.can_manage_project_photo_covers() to authenticated;

alter policy "project_photo_covers_insert_admins_and_photo_users"
on public.project_photo_covers
to authenticated
with check ((select private.can_manage_project_photo_covers()));

alter policy "project_photo_covers_update_admins_and_photo_users"
on public.project_photo_covers
to authenticated
using ((select private.can_manage_project_photo_covers()))
with check ((select private.can_manage_project_photo_covers()));
