drop policy if exists project_photo_tasks_select_authenticated on public.project_photo_tasks;
drop policy if exists project_photo_tasks_insert_authenticated on public.project_photo_tasks;
drop policy if exists project_photo_tasks_update_authenticated on public.project_photo_tasks;
drop policy if exists project_photo_tasks_delete_authenticated on public.project_photo_tasks;

create policy project_photo_tasks_select_admin_or_pe_only
on public.project_photo_tasks
for select
to authenticated
using (
  (
    (select public.current_email()) = 'pe@teroberts'
  )
  or exists (
    select 1
    from public.pm_admins a
    where a.user_id = (select auth.uid())
  )
);

create policy project_photo_tasks_insert_admin_or_pe_only
on public.project_photo_tasks
for insert
to authenticated
with check (
  (
    (
      (select public.current_email()) = 'pe@teroberts'
    )
    or exists (
      select 1
      from public.pm_admins a
      where a.user_id = (select auth.uid())
    )
  )
  and exists (
    select 1
    from public.project_photo_assets a
    where a.id = project_photo_tasks.asset_id
      and coalesce(a.is_deleted, false) = false
  )
  and length(trim(both from project_photo_tasks.task_text)) > 0
);

create policy project_photo_tasks_update_admin_or_pe_only
on public.project_photo_tasks
for update
to authenticated
using (
  (
    (select public.current_email()) = 'pe@teroberts'
  )
  or exists (
    select 1
    from public.pm_admins a
    where a.user_id = (select auth.uid())
  )
)
with check (
  (
    (
      (select public.current_email()) = 'pe@teroberts'
    )
    or exists (
      select 1
      from public.pm_admins a
      where a.user_id = (select auth.uid())
    )
  )
  and exists (
    select 1
    from public.project_photo_assets a
    where a.id = project_photo_tasks.asset_id
      and coalesce(a.is_deleted, false) = false
  )
  and length(trim(both from project_photo_tasks.task_text)) > 0
);

create policy project_photo_tasks_delete_admin_or_pe_only
on public.project_photo_tasks
for delete
to authenticated
using (
  (
    (select public.current_email()) = 'pe@teroberts'
  )
  or exists (
    select 1
    from public.pm_admins a
    where a.user_id = (select auth.uid())
  )
);
