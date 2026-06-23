create index if not exists idx_project_photo_assets_project_id
  on public.project_photo_assets (project_id);

create index if not exists idx_project_photo_comments_asset_id
  on public.project_photo_comments (asset_id);

create index if not exists idx_project_photo_covers_updated_by
  on public.project_photo_covers (updated_by);

create index if not exists idx_project_photo_edits_asset_id
  on public.project_photo_edits (asset_id);

create index if not exists idx_project_photo_tasks_created_by_user_id
  on public.project_photo_tasks (created_by_user_id);
