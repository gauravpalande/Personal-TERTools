alter policy "paving_foreman_suggestions_admin_only"
on public.paving_foreman_suggestions
to authenticated
using ((select private.is_paving_admin()))
with check ((select private.is_paving_admin()));
