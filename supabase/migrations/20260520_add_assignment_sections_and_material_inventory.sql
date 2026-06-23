create table if not exists public.assignment_inventory_sections (
  id uuid primary key default gen_random_uuid(),
  section_type text not null check (section_type in ('employees', 'material')),
  name text not null,
  sort_order integer,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_type, name)
);

create table if not exists public.assignment_materials (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.assignment_inventory_sections(id) on delete restrict,
  name text not null,
  unit text,
  notes text,
  is_available boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.assignment_inventory_sections enable row level security;
alter table public.assignment_materials enable row level security;

drop policy if exists assignment_inventory_sections_select_authenticated on public.assignment_inventory_sections;
drop policy if exists assignment_inventory_sections_insert_staff on public.assignment_inventory_sections;
drop policy if exists assignment_inventory_sections_update_staff on public.assignment_inventory_sections;
drop policy if exists assignment_inventory_sections_delete_staff on public.assignment_inventory_sections;

drop policy if exists assignment_materials_select_authenticated on public.assignment_materials;
drop policy if exists assignment_materials_insert_staff on public.assignment_materials;
drop policy if exists assignment_materials_update_staff on public.assignment_materials;
drop policy if exists assignment_materials_delete_staff on public.assignment_materials;

create policy assignment_inventory_sections_select_authenticated
  on public.assignment_inventory_sections
  for select
  to authenticated
  using (true);

create policy assignment_inventory_sections_insert_staff
  on public.assignment_inventory_sections
  for insert
  to authenticated
  with check (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create policy assignment_inventory_sections_update_staff
  on public.assignment_inventory_sections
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

create policy assignment_inventory_sections_delete_staff
  on public.assignment_inventory_sections
  for delete
  to authenticated
  using (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create policy assignment_materials_select_authenticated
  on public.assignment_materials
  for select
  to authenticated
  using (true);

create policy assignment_materials_insert_staff
  on public.assignment_materials
  for insert
  to authenticated
  with check (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create policy assignment_materials_update_staff
  on public.assignment_materials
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

create policy assignment_materials_delete_staff
  on public.assignment_materials
  for delete
  to authenticated
  using (
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in ('pa@teroberts.com', 'dispatch@teroberts.com')
    or exists (select 1 from public.pm_admins a where a.user_id = (select auth.uid()))
  );

create index if not exists assignment_inventory_sections_type_sort_idx
  on public.assignment_inventory_sections(section_type, sort_order nulls last, name);

create index if not exists assignment_materials_section_name_idx
  on public.assignment_materials(section_id, name);

grant select, insert, update, delete on public.assignment_inventory_sections to authenticated;
grant select, insert, update, delete on public.assignment_materials to authenticated;
