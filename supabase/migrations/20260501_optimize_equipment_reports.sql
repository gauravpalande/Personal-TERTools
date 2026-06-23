create index if not exists equipment_reports_project_id_idx
  on public.equipment_reports (project_id);

create index if not exists equipment_reports_equipment_id_idx
  on public.equipment_reports (equipment_id);

create index if not exists equipment_reports_submitted_by_user_id_idx
  on public.equipment_reports (submitted_by_user_id);

create index if not exists equipment_reports_done_by_user_id_idx
  on public.equipment_reports (done_by_user_id);

create index if not exists equipment_report_comments_created_by_user_id_idx
  on public.equipment_report_comments (created_by_user_id);

drop policy if exists "equipment reports update authenticated" on public.equipment_reports;

create policy "equipment reports update authenticated"
  on public.equipment_reports
  for update
  to authenticated
  using (
    status = 'approved'
    or (
      status = 'pending'
      and exists (
        select 1
        from public.pm_access a
        where a.user_id = (select auth.uid())
          and a.role = 'admin'
      )
    )
  )
  with check (
    status = 'done'
    or (
      status in ('approved', 'denied')
      and exists (
        select 1
        from public.pm_access a
        where a.user_id = (select auth.uid())
          and a.role = 'admin'
      )
    )
  );
