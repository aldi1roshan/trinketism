-- Identity: staff profiles, roles and the helpers every RLS policy relies on.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- Nothing in this schema or in public is callable/readable unless granted below.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;

create type public.app_role as enum ('owner', 'staff');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  role public.app_role not null default 'staff',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is
  'Dashboard users. New auth users start inactive; an owner grants access.';

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Every auth user gets an inactive staff profile. Access is never derived from
-- sign-up metadata, so a stray public sign-up grants nothing.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active
  );
$$;

create or replace function private.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active and p.role = 'owner'
  );
$$;

create or replace function private.require_staff()
returns public.profiles language plpgsql stable security definer set search_path = '' as $$
declare v public.profiles;
begin
  select * into v from public.profiles where id = auth.uid() and is_active;
  if not found then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;
  return v;
end $$;

create or replace function private.require_owner()
returns public.profiles language plpgsql stable security definer set search_path = '' as $$
declare v public.profiles;
begin
  select * into v from public.profiles where id = auth.uid() and is_active and role = 'owner';
  if not found then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;
  return v;
end $$;

grant execute on function private.is_staff(), private.is_owner() to anon, authenticated;

-- Owner-only access management. Guards against locking everyone out.
create or replace function public.set_user_access(
  p_user_id uuid, p_full_name text, p_role public.app_role, p_is_active boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  -- Serialise so two owners cannot demote each other at the same moment.
  perform pg_advisory_xact_lock(hashtext('trinketism.owner_guard'));

  update public.profiles
     set full_name = trim(p_full_name), role = p_role, is_active = p_is_active
   where id = p_user_id;
  if not found then
    raise exception 'USER_NOT_FOUND';
  end if;

  if not exists (select 1 from public.profiles where role = 'owner' and is_active) then
    raise exception 'LAST_OWNER';
  end if;
end $$;
grant execute on function public.set_user_access(uuid, text, public.app_role, boolean) to authenticated;

-- First-run bootstrap. Not granted to any API role: run it from the SQL editor.
create or replace function private.bootstrap_owner(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles where role = 'owner' and is_active) then
    raise exception 'An active owner already exists. Manage users from the dashboard.';
  end if;
  update public.profiles set role = 'owner', is_active = true where lower(email) = lower(p_email);
  if not found then
    raise exception 'No user with email %. Create it under Authentication > Users first.', p_email;
  end if;
end $$;

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
create policy "Users read own profile, owners read all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_owner()));
