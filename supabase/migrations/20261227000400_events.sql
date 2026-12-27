-- Bazaar / event booths and what they cost to run.

create type public.event_status as enum ('planned', 'active', 'completed', 'cancelled');
create type public.expense_category as enum
  ('booth_rent', 'transport', 'staffing', 'meals', 'packaging', 'marketing', 'other');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  location text not null check (char_length(location) between 2 and 200),
  booth text check (char_length(booth) <= 60),
  starts_on date not null,
  ends_on date not null,
  status public.event_status not null default 'planned',
  is_public boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index events_status_idx on public.events (status, starts_on);
create trigger events_touch before update on public.events
  for each row execute function private.touch_updated_at();

create table public.event_expenses (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  category public.expense_category not null,
  description text not null default '' check (char_length(description) <= 200),
  amount bigint not null check (amount > 0 and amount <= 10000000000),
  spent_on date not null,
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index event_expenses_event_idx on public.event_expenses (event_id);
create index event_expenses_created_by_idx on public.event_expenses (created_by);

alter table public.events enable row level security;
alter table public.event_expenses enable row level security;

grant select (id, name, location, booth, starts_on, ends_on, status, is_public) on public.events to anon;
grant select on public.events to authenticated;
grant insert (name, location, booth, starts_on, ends_on, status, is_public, notes),
      update (name, location, booth, starts_on, ends_on, status, is_public, notes),
      delete on public.events to authenticated;
create policy "Public reads announced events" on public.events for select to anon
  using (is_public and status in ('planned', 'active'));
create policy "Staff read events" on public.events for select to authenticated using ((select private.is_staff()));
create policy "Owner inserts events" on public.events for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates events" on public.events for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes events" on public.events for delete to authenticated using ((select private.is_owner()));

grant select on public.event_expenses to authenticated;
grant insert (event_id, category, description, amount, spent_on),
      update (category, description, amount, spent_on), delete on public.event_expenses to authenticated;
create policy "Owner reads expenses" on public.event_expenses for select to authenticated using ((select private.is_owner()));
create policy "Owner inserts expenses" on public.event_expenses for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates expenses" on public.event_expenses for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes expenses" on public.event_expenses for delete to authenticated using ((select private.is_owner()));
