create table if not exists public.project_photo_tasks (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.project_photo_assets(id) on delete cascade,
  task_text text not null,
  created_by_user_id uuid references auth.users(id),
  created_by_email text,
  created_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists project_photo_tasks_asset_id_task_uidx
  on public.project_photo_tasks (asset_id, lower(task_text));

alter table public.project_photo_tasks enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_photo_tasks'
      and policyname = 'project_photo_tasks_select_authenticated'
  ) then
    create policy project_photo_tasks_select_authenticated
      on public.project_photo_tasks
      for select
      to authenticated
      using (true);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_photo_tasks'
      and policyname = 'project_photo_tasks_insert_authenticated'
  ) then
    create policy project_photo_tasks_insert_authenticated
      on public.project_photo_tasks
      for insert
      to authenticated
      with check (true);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_photo_tasks'
      and policyname = 'project_photo_tasks_update_authenticated'
  ) then
    create policy project_photo_tasks_update_authenticated
      on public.project_photo_tasks
      for update
      to authenticated
      using (true)
      with check (true);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'project_photo_tasks'
      and policyname = 'project_photo_tasks_delete_authenticated'
  ) then
    create policy project_photo_tasks_delete_authenticated
      on public.project_photo_tasks
      for delete
      to authenticated
      using (true);
  end if;
end
$$;
