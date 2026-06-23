alter policy "paving_jobs_delete_admin_only"
on public.paving_jobs
to authenticated
using (
  (
    select exists (
      select 1
      from public.pm_admins as a
      where a.user_id = (select auth.uid())
    )
  )
  or (
    select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'pa@teroberts.com'
  )
);

alter policy "paving_jobs_insert_admin_only"
on public.paving_jobs
to authenticated
with check (
  (
    select exists (
      select 1
      from public.pm_admins as a
      where a.user_id = (select auth.uid())
    )
  )
  or (
    select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'pa@teroberts.com'
  )
);

alter policy "paving_jobs_update_admin_only"
on public.paving_jobs
to authenticated
using (
  (
    select exists (
      select 1
      from public.pm_admins as a
      where a.user_id = (select auth.uid())
    )
  )
  or (
    select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'pa@teroberts.com'
  )
)
with check (
  (
    select exists (
      select 1
      from public.pm_admins as a
      where a.user_id = (select auth.uid())
    )
  )
  or (
    select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'pa@teroberts.com'
  )
);

alter policy "paving_logs_admin_only"
on public.paving_logs
to authenticated
using (
  (
    select exists (
      select 1
      from public.pm_admins as a
      where a.user_id = (select auth.uid())
    )
  )
  or (
    select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'pa@teroberts.com'
  )
)
with check (
  (
    select exists (
      select 1
      from public.pm_admins as a
      where a.user_id = (select auth.uid())
    )
  )
  or (
    select lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'pa@teroberts.com'
  )
);
