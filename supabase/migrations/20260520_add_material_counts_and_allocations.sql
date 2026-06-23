alter table public.assignment_materials
  add column if not exists quantity_on_hand integer not null default 0;

alter table public.assignment_materials
  drop constraint if exists assignment_materials_quantity_on_hand_nonnegative;

alter table public.assignment_materials
  add constraint assignment_materials_quantity_on_hand_nonnegative check (quantity_on_hand >= 0);

create table if not exists public.assignment_material_allocations (
  material_id uuid not null references public.assignment_materials(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  quantity integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (material_id, project_id),
  constraint assignment_material_allocations_quantity_positive check (quantity > 0)
);

alter table public.assignment_material_allocations enable row level security;

drop policy if exists assignment_material_allocations_select_authenticated on public.assignment_material_allocations;
drop policy if exists assignment_material_allocations_insert_staff on public.assignment_material_allocations;
drop policy if exists assignment_material_allocations_update_staff on public.assignment_material_allocations;
drop policy if exists assignment_material_allocations_delete_staff on public.assignment_material_allocations;

create policy assignment_material_allocations_select_authenticated
  on public.assignment_material_allocations
  for select
  to authenticated
  using (true);

create policy assignment_material_allocations_insert_staff
  on public.assignment_material_allocations
  for insert
  to authenticated
  with check (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create policy assignment_material_allocations_update_staff
  on public.assignment_material_allocations
  for update
  to authenticated
  using (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  )
  with check (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create policy assignment_material_allocations_delete_staff
  on public.assignment_material_allocations
  for delete
  to authenticated
  using (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create index if not exists assignment_material_allocations_project_idx
  on public.assignment_material_allocations(project_id);

grant select, insert, update, delete on public.assignment_material_allocations to authenticated;
