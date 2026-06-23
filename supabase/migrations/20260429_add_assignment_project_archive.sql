alter table public.projects
  add column if not exists is_archived boolean not null default false,
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by text;

create index if not exists projects_is_archived_name_idx
  on public.projects (is_archived, name);

create or replace function public.archive_assignment_project(
  p_project_id uuid,
  p_actor text default null
)
returns public.projects
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project public.projects;
  v_actor text := nullif(btrim(coalesce(p_actor, '')), '');
begin
  delete from public.project_assignments
  where project_id = p_project_id;

  delete from public.equipment_assignments
  where project_id = p_project_id;

  update public.equipment
  set project_id = null
  where project_id = p_project_id;

  update public.projects
  set is_archived = true,
      archived_at = now(),
      archived_by = coalesce(v_actor, archived_by)
  where id = p_project_id
  returning * into v_project;

  if not found then
    raise exception 'Project not found: %', p_project_id;
  end if;

  return v_project;
end;
$$;

create or replace function public.unarchive_assignment_project(
  p_project_id uuid
)
returns public.projects
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project public.projects;
begin
  update public.projects
  set is_archived = false,
      archived_at = null,
      archived_by = null
  where id = p_project_id
  returning * into v_project;

  if not found then
    raise exception 'Project not found: %', p_project_id;
  end if;

  return v_project;
end;
$$;

revoke all on function public.archive_assignment_project(uuid, text) from public;
revoke all on function public.unarchive_assignment_project(uuid) from public;

grant execute on function public.archive_assignment_project(uuid, text) to authenticated;
grant execute on function public.unarchive_assignment_project(uuid) to authenticated;
