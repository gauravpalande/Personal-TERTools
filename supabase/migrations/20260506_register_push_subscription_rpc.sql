create or replace function public.register_push_subscription(
  p_endpoint text,
  p_subscription jsonb,
  p_user_agent text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_subscription_id uuid;
begin
  if v_user_id is null then
    raise exception 'Please sign in before enabling notifications.';
  end if;

  if nullif(trim(p_endpoint), '') is null then
    raise exception 'Browser did not return a push endpoint.';
  end if;

  if p_subscription is null or jsonb_typeof(p_subscription) <> 'object' then
    raise exception 'Browser did not return a valid push subscription.';
  end if;

  insert into public.push_subscriptions (
    user_id,
    endpoint,
    subscription,
    user_agent,
    enabled,
    last_error,
    last_error_at
  )
  values (
    v_user_id,
    trim(p_endpoint),
    p_subscription,
    p_user_agent,
    true,
    null,
    null
  )
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        subscription = excluded.subscription,
        user_agent = excluded.user_agent,
        enabled = true,
        last_error = null,
        last_error_at = null
  returning id into v_subscription_id;

  return v_subscription_id;
end;
$$;

revoke all on function public.register_push_subscription(text, jsonb, text) from public;
revoke all on function public.register_push_subscription(text, jsonb, text) from anon;
grant execute on function public.register_push_subscription(text, jsonb, text) to authenticated;
