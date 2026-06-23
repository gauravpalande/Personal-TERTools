revoke all on function public.register_push_subscription(text, jsonb, text) from public;
revoke all on function public.register_push_subscription(text, jsonb, text) from anon;
revoke all on function public.register_push_subscription(text, jsonb, text) from authenticated;
grant execute on function public.register_push_subscription(text, jsonb, text) to authenticated;
