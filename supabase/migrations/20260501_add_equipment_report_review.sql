alter table public.equipment_reports
  drop constraint if exists equipment_reports_status_check;

update public.equipment_reports
set status = 'approved'
where status = 'open';

alter table public.equipment_reports
  alter column status set default 'pending',
  add constraint equipment_reports_status_check
    check (status in ('pending', 'approved', 'denied', 'done'));

drop policy if exists "equipment reports update authenticated" on public.equipment_reports;
drop policy if exists "equipment reports admin review" on public.equipment_reports;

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
