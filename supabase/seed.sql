-- Enable the extension for UUIDs if needed
create extension if not exists pgcrypto;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role text,
  is_available boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  capacity int,
  description text,
  created_at timestamptz default now()
);

create table if not exists public.project_assignments (
  employee_id uuid not null references public.employees(id) on delete cascade,
  project_id  uuid references public.projects(id) on delete cascade,
  assigned_at timestamptz default now(),
  primary key (employee_id)
);

-- view for join convenience
drop view if exists public.v_employees_with_project;
create view public.v_employees_with_project as
select e.*, pa.project_id
from employees e
left join project_assignments pa on pa.employee_id = e.id;

-- RLS
alter table employees enable row level security;
alter table projects enable row level security;
alter table project_assignments enable row level security;

-- policies (idempotent-ish cleanup)
do $$
begin
  if exists (select 1 from pg_policies where schemaname='public' and tablename='project_assignments' and policyname='write') then
    execute 'drop policy "write" on public.project_assignments';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='project_assignments' and policyname='read') then
    execute 'drop policy "read" on public.project_assignments';
  end if;
end $$;

drop policy if exists pa_select on project_assignments;
drop policy if exists pa_insert on project_assignments;
drop policy if exists pa_update on project_assignments;
drop policy if exists pa_delete on project_assignments;

create policy pa_select on project_assignments for select to authenticated using (true);
create policy pa_insert on project_assignments for insert to authenticated with check (true);
create policy pa_update on project_assignments for update to authenticated using (true) with check (true);
create policy pa_delete on project_assignments for delete to authenticated using (true);

drop policy if exists e_read on employees;
drop policy if exists p_read on projects;

create policy e_read on employees for select to authenticated using (true);
create policy p_read on projects for select to authenticated using (true);

-- Seed data (only if empty)
insert into projects (name, capacity, description)
select * from (values
  ('Alpha', 4, 'Internal tool'),
  ('Beta', 3, 'Client site upgrade'),
  ('Gamma', 5, 'Mobile app')
) v(name, capacity, description)
where not exists (select 1 from projects);

insert into employees (full_name, role)
select * from (values
  ('Alice Johnson','Frontend Engineer'),
  ('Brian Smith','Backend Engineer'),
  ('Chris Lee','QA Analyst'),
  ('Dana Kapoor','PM'),
  ('Evan Wu','Full-stack Engineer')
) v(full_name, role)
where not exists (select 1 from employees);