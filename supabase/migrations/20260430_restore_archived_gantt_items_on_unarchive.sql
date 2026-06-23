alter table public.project_timelines
  add column if not exists hidden_while_archived boolean not null default false;

alter table public.project_gantt_overrides
  add column if not exists hidden_while_archived boolean not null default false;

create index if not exists project_timelines_project_id_hidden_while_archived_idx
  on public.project_timelines (project_id, hidden_while_archived);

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
  set hidden_while_archived = false
  where project_id = p_project_id
    and hidden_while_archived = true;

  return v_project;
end;
$$;
