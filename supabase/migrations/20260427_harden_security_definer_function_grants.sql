revoke execute on function public.create_employee(
  text,
  text,
  text,
  text,
  text,
  text
) from public, anon;

revoke execute on function public.update_employee(
  uuid,
  text,
  text,
  text,
  text,
  text,
  text,
  boolean
) from public, anon;

revoke execute on function public.employee_name_hints()
from public, anon;

revoke execute on function public.is_pm_admin()
from public, anon;

revoke execute on function public.is_pm_admin(uuid)
from public, anon;

revoke execute on function public.pm_delete_pnl_row(
  uuid,
  text,
  uuid
) from public, anon;

revoke execute on function public.pm_delete_project_keep_jobs(uuid)
from public, anon;

revoke execute on function public.refresh_project_photo_summary(uuid)
from public, anon;
