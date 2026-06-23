create table if not exists public.equipment_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  project_name text not null,
  equipment_id uuid references public.equipment(id) on delete set null,
  equipment_label text,
  severity integer not null check (severity between 1 and 5),
  issue_description text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'done')),
  is_archived boolean not null default false,
  archived_at timestamptz,
  submitted_by_user_id uuid references auth.users(id) on delete set null,
  submitted_by_email text,
  submitted_at timestamptz not null default now(),
  done_by_user_id uuid references auth.users(id) on delete set null,
  done_by_email text,
  done_at timestamptz
);

create table if not exists public.equipment_report_comments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.equipment_reports(id) on delete cascade,
  comment_text text not null,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_by_email text,
  created_at timestamptz not null default now()
);

create index if not exists equipment_reports_status_submitted_idx
  on public.equipment_reports (status, submitted_at desc);

create index if not exists equipment_reports_archived_status_submitted_idx
  on public.equipment_reports (is_archived, status, submitted_at desc);

create index if not exists equipment_reports_project_id_idx
  on public.equipment_reports (project_id);

create index if not exists equipment_reports_equipment_id_idx
  on public.equipment_reports (equipment_id);

create index if not exists equipment_reports_submitted_by_user_id_idx
  on public.equipment_reports (submitted_by_user_id);

create index if not exists equipment_reports_done_by_user_id_idx
  on public.equipment_reports (done_by_user_id);

create index if not exists equipment_report_comments_report_created_idx
  on public.equipment_report_comments (report_id, created_at asc);

create index if not exists equipment_report_comments_created_by_user_id_idx
  on public.equipment_report_comments (created_by_user_id);

alter table public.equipment_reports enable row level security;
alter table public.equipment_report_comments enable row level security;

drop policy if exists "equipment reports read authenticated" on public.equipment_reports;
drop policy if exists "equipment reports insert authenticated" on public.equipment_reports;
drop policy if exists "equipment reports update authenticated" on public.equipment_reports;
drop policy if exists "equipment reports admin review" on public.equipment_reports;
drop policy if exists "equipment report comments read authenticated" on public.equipment_report_comments;
drop policy if exists "equipment report comments insert authenticated" on public.equipment_report_comments;

create policy "equipment reports read authenticated"
  on public.equipment_reports
  for select
  to authenticated
  using (true);

create policy "equipment reports insert authenticated"
  on public.equipment_reports
  for insert
  to authenticated
  with check ((select auth.uid()) = submitted_by_user_id);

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

create policy "equipment report comments read authenticated"
  on public.equipment_report_comments
  for select
  to authenticated
  using (true);

create policy "equipment report comments insert authenticated"
  on public.equipment_report_comments
  for insert
  to authenticated
  with check ((select auth.uid()) = created_by_user_id);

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
