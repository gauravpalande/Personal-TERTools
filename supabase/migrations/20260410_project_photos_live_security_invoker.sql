create or replace view public.project_photos_live
with (security_invoker = true) as
select
  p.id,
  p.project_id,
  p.storage_bucket,
  p.storage_path,
  p.original_filename,
  p.mime_type,
  p.size_bytes,
  p.created_at,
  p.created_by,
  p.created_by_email,
  p.created_by_name,
  p.section,
  p.taken_at,
  p.location_label
from public.project_photos as p
join storage.objects as o
  on o.bucket_id = p.storage_bucket
 and o.name = p.storage_path;
