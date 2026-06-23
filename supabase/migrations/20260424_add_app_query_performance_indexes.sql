create index if not exists idx_pm_employees_full_name
  on public.pm_employees (full_name);

create index if not exists idx_pm_pnl_change_logs_employee_at
  on public.pm_pnl_change_logs (employee_id, at desc);

create index if not exists idx_project_photo_tasks_asset_created_at
  on public.project_photo_tasks (asset_id, created_at asc);

create index if not exists idx_project_photo_comments_asset_created_at
  on public.project_photo_comments (asset_id, created_at asc);

create index if not exists idx_project_photo_edits_asset_version_created_at
  on public.project_photo_edits (asset_id, version_no desc, created_at desc);
