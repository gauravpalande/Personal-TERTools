alter table public.equipment_reports
  add column if not exists is_archived boolean not null default false,
  add column if not exists archived_at timestamptz;

create index if not exists equipment_reports_archived_status_submitted_idx
  on public.equipment_reports (is_archived, status, submitted_at desc);

create or replace function public.archive_old_equipment_reports()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  update public.equipment_reports
  set is_archived = true,
      archived_at = coalesce(archived_at, now())
  where is_archived = false
    and status in ('denied', 'done')
    and submitted_at <= now() - interval '7 days';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.archive_old_equipment_reports() from public;
revoke all on function public.archive_old_equipment_reports() from anon;
grant execute on function public.archive_old_equipment_reports() to authenticated;
