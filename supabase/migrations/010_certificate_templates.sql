-- Shared certificate design, accessible through the app's custom login sessions.
create table if not exists public.certificate_templates (
  template_key text primary key check (template_key = 'default'),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  updated_by uuid references public.app_users(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (pg_column_size(config) <= 1100000)
);

alter table public.certificate_templates enable row level security;
revoke all on table public.certificate_templates from anon, authenticated;

create or replace function public.get_certificate_template(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  saved_config jsonb;
begin
  if not exists (
    select 1
    from public.login_sessions s
    join public.app_users u on u.id = s.user_id
    where s.token = p_session_token
      and s.revoked_at is null
      and s.expires_at > now()
      and u.is_active
  ) then
    raise exception 'Active session required';
  end if;

  select config into saved_config
  from public.certificate_templates
  where template_key = 'default';

  return saved_config;
end;
$$;

create or replace function public.save_certificate_template(
  p_session_token uuid,
  p_config jsonb
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  editor_id uuid;
begin
  select u.id into editor_id
  from public.login_sessions s
  join public.app_users u on u.id = s.user_id
  where s.token = p_session_token
    and s.revoked_at is null
    and s.expires_at > now()
    and u.role = 'super_admin'
    and u.is_active;

  if editor_id is null then
    raise exception 'Only an active super admin can change the certificate design';
  end if;

  if p_config is null or jsonb_typeof(p_config) <> 'object' then
    raise exception 'Certificate design must be a JSON object';
  end if;

  if pg_column_size(p_config) > 1100000 then
    raise exception 'Certificate design is too large; use smaller logo images';
  end if;

  insert into public.certificate_templates (template_key, config, updated_by, updated_at)
  values ('default', p_config, editor_id, now())
  on conflict (template_key) do update
    set config = excluded.config,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.get_certificate_template(uuid) from public;
revoke all on function public.save_certificate_template(uuid, jsonb) from public;
grant execute on function public.get_certificate_template(uuid) to anon, authenticated;
grant execute on function public.save_certificate_template(uuid, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
