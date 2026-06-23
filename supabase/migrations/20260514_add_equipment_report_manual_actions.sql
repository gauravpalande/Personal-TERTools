create or replace function public.can_manage_equipment_report(p_report_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.equipment_reports r
    where r.id = p_report_id
      and (
        r.status <> 'pending'
        or
        r.submitted_by_user_id = (select auth.uid())
        or exists (
          select 1
          from public.pm_access a
          where a.user_id = (select auth.uid())
            and a.role = 'admin'
        )
      )
  );
$$;

create or replace function public.archive_equipment_report(p_report_id uuid)
returns public.equipment_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.equipment_reports;
begin
  if not public.can_manage_equipment_report(p_report_id) then
    raise exception 'Not allowed to archive this report.';
  end if;

  update public.equipment_reports
  set is_archived = true,
      archived_at = coalesce(archived_at, now())
  where id = p_report_id
  returning * into v_report;

  if v_report.id is null then
    raise exception 'Report not found.';
  end if;

  return v_report;
end;
$$;

create or replace function public.delete_equipment_report(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_equipment_report(p_report_id) then
    raise exception 'Not allowed to delete this report.';
  end if;

  delete from public.equipment_reports
  where id = p_report_id;

  if not found then
    raise exception 'Report not found.';
  end if;
end;
$$;

revoke all on function public.can_manage_equipment_report(uuid) from public;
revoke all on function public.can_manage_equipment_report(uuid) from anon;
revoke all on function public.can_manage_equipment_report(uuid) from authenticated;
revoke all on function public.archive_equipment_report(uuid) from public;
revoke all on function public.archive_equipment_report(uuid) from anon;
revoke all on function public.delete_equipment_report(uuid) from public;
revoke all on function public.delete_equipment_report(uuid) from anon;

grant execute on function public.archive_equipment_report(uuid) to authenticated;
grant execute on function public.delete_equipment_report(uuid) to authenticated;
