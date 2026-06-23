alter table public.project_timelines
  add column if not exists hidden_while_archived boolean not null default false;

alter table public.project_gantt_overrides
  add column if not exists hidden_while_archived boolean not null default false;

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

  update public.project_timelines
  set hidden_while_archived = true
  where project_id = p_project_id
    and hidden_while_archived = false;

  insert into public.project_gantt_overrides (
    project_id,
    hidden,
    hidden_while_archived
  )
  values (
    p_project_id,
    true,
    true
  )
  on conflict (project_id) do update
  set hidden = true,
      hidden_while_archived =
        case
          when public.project_gantt_overrides.hidden = true then public.project_gantt_overrides.hidden_while_archived
          else true
        end;

  return v_project;
end;
$$;

revoke all on function public.archive_assignment_project(uuid, text) from public;
revoke all on function public.archive_assignment_project(uuid, text) from anon;
grant execute on function public.archive_assignment_project(uuid, text) to authenticated;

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

  update public.project_timelines
  set hidden_while_archived = false
  where project_id = p_project_id
    and hidden_while_archived = true;

  update public.project_gantt_overrides
  set hidden = false,
      hidden_while_archived = false
  where project_id = p_project_id
    and hidden_while_archived = true;

  return v_project;
end;
$$;

revoke all on function public.unarchive_assignment_project(uuid) from public;
revoke all on function public.unarchive_assignment_project(uuid) from anon;
grant execute on function public.unarchive_assignment_project(uuid) to authenticated;
