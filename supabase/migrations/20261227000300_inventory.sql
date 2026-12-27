-- Central inventory with weighted-average cost and an append-only ledger.
-- Costs live apart from quantities so that staff can see stock but not margins.

create type public.stock_movement_type as enum
  ('receive', 'sale', 'cancel_return', 'refund_return', 'adjustment');

create table public.product_stock (
  product_id uuid primary key references public.products (id) on delete cascade,
  on_hand integer not null default 0 check (on_hand >= 0), -- last line of defence against overselling
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  is_low boolean generated always as (on_hand <= low_stock_threshold) stored,
  updated_at timestamptz not null default now()
);

create table public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  avg_cost numeric(14, 4) not null default 0 check (avg_cost >= 0),
  updated_at timestamptz not null default now()
);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete restrict,
  type public.stock_movement_type not null,
  quantity integer not null check (quantity <> 0),
  balance_after integer not null,
  unit_cost numeric(14, 4) not null,
  avg_cost_after numeric(14, 4) not null,
  note text not null default '',
  transaction_id uuid,
  idempotency_key uuid unique,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index stock_movements_product_idx on public.stock_movements (product_id, id desc);
create index stock_movements_created_by_idx on public.stock_movements (created_by);

create or replace function private.create_stock_rows()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.product_stock (product_id) values (new.id);
  insert into public.product_costs (product_id) values (new.id);
  return new;
end $$;
create trigger products_create_stock after insert on public.products
  for each row execute function private.create_stock_rows();

create or replace function private.sync_in_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.products set in_stock = new.on_hand > 0
   where id = new.product_id and in_stock is distinct from (new.on_hand > 0);
  return new;
end $$;
create trigger product_stock_sync after insert or update of on_hand on public.product_stock
  for each row execute function private.sync_in_stock();

-- The only code path that changes stock. Locks the row, recomputes the weighted
-- average when units come in at a known cost, and writes the ledger entry.
-- p_unit_cost null = move at the current average. Returns the unit cost applied.
create or replace function private.move_stock(
  p_product_id uuid, p_type public.stock_movement_type, p_quantity integer,
  p_unit_cost numeric, p_note text, p_transaction_id uuid, p_actor uuid,
  p_idempotency_key uuid default null
) returns numeric language plpgsql security definer set search_path = '' as $$
declare
  v_on_hand integer; v_avg numeric; v_new integer; v_cost numeric; v_new_avg numeric;
begin
  select s.on_hand into v_on_hand from public.product_stock s
   where s.product_id = p_product_id for update;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
  select c.avg_cost into v_avg from public.product_costs c where c.product_id = p_product_id;

  v_new := v_on_hand + p_quantity;
  if v_new < 0 then
    raise exception 'INSUFFICIENT_STOCK' using
      detail = (select p.name from public.products p where p.id = p_product_id),
      hint = v_on_hand::text;
  end if;

  v_cost := coalesce(p_unit_cost, v_avg);
  if p_quantity > 0 then
    v_new_avg := round((v_on_hand * v_avg + p_quantity * v_cost) / v_new, 4);
  else
    v_new_avg := v_avg;
  end if;

  update public.product_stock set on_hand = v_new, updated_at = now() where product_id = p_product_id;
  if v_new_avg <> v_avg then
    update public.product_costs set avg_cost = v_new_avg, updated_at = now() where product_id = p_product_id;
  end if;
  insert into public.stock_movements
    (product_id, type, quantity, balance_after, unit_cost, avg_cost_after, note, transaction_id, idempotency_key, created_by)
  values (p_product_id, p_type, p_quantity, v_new, v_cost, v_new_avg, coalesce(p_note, ''), p_transaction_id, p_idempotency_key, p_actor);
  return v_cost;
end $$;

-- True when this exact change was already recorded; an error when the key was
-- used for something else, so an edited retry is never silently dropped.
create or replace function private.stock_key_used(p_key uuid, p_product_id uuid, p_quantity integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v public.stock_movements;
begin
  select * into v from public.stock_movements where idempotency_key = p_key;
  if not found then return false; end if;
  if v.product_id <> p_product_id or v.quantity <> p_quantity then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
  return true;
end $$;

create or replace function public.receive_stock(
  p_product_id uuid, p_quantity integer, p_unit_cost numeric, p_note text, p_idempotency_key uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor public.profiles := private.require_owner();
begin
  if p_idempotency_key is null then raise exception 'INVALID_INPUT'; end if;
  if p_quantity is null or p_quantity not between 1 and 100000
     or p_unit_cost is null or p_unit_cost < 0 or p_unit_cost > 1000000000 then
    raise exception 'INVALID_INPUT';
  end if;
  -- Lock first so a concurrent retry waits here and then sees the recorded key.
  perform 1 from public.product_stock where product_id = p_product_id for update;
  if private.stock_key_used(p_idempotency_key, p_product_id, p_quantity) then return; end if;
  perform private.move_stock(p_product_id, 'receive', p_quantity, p_unit_cost, left(p_note, 300), null, v_actor.id, p_idempotency_key);
end $$;

create or replace function public.adjust_stock(
  p_product_id uuid, p_quantity integer, p_note text, p_idempotency_key uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor public.profiles := private.require_owner();
begin
  if p_idempotency_key is null or p_quantity is null or p_quantity = 0 or abs(p_quantity) > 100000
     or coalesce(trim(p_note), '') = '' then
    raise exception 'INVALID_INPUT';
  end if;
  perform 1 from public.product_stock where product_id = p_product_id for update;
  if private.stock_key_used(p_idempotency_key, p_product_id, p_quantity) then return; end if;
  perform private.move_stock(p_product_id, 'adjustment', p_quantity, null, left(trim(p_note), 300), null, v_actor.id, p_idempotency_key);
end $$;

grant execute on function
  public.receive_stock(uuid, integer, numeric, text, uuid),
  public.adjust_stock(uuid, integer, text, uuid) to authenticated;

alter table public.product_stock enable row level security;
alter table public.product_costs enable row level security;
alter table public.stock_movements enable row level security;

grant select on public.product_stock, public.product_costs, public.stock_movements to authenticated;
grant update (low_stock_threshold) on public.product_stock to authenticated;
create policy "Staff read stock" on public.product_stock for select to authenticated using ((select private.is_staff()));
create policy "Owner sets threshold" on public.product_stock for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner reads costs" on public.product_costs for select to authenticated using ((select private.is_owner()));
create policy "Owner reads movements" on public.stock_movements for select to authenticated using ((select private.is_owner()));
