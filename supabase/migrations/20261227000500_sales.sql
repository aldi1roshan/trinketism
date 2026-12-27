-- POS transactions. All writes go through the functions below; no API role can
-- insert, update or delete a sale directly, so history cannot be rewritten.

create type public.payment_method as enum ('cash', 'qris');
create type public.transaction_status as enum
  ('completed', 'cancelled', 'partially_refunded', 'refunded');

create sequence public.transaction_number_seq;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  event_id uuid not null references public.events (id) on delete restrict,
  cashier_id uuid not null references public.profiles (id) on delete restrict,
  cashier_name text not null,
  payment_method public.payment_method not null,
  status public.transaction_status not null default 'completed',
  total bigint not null check (total >= 0),
  refunded_total bigint not null default 0 check (refunded_total >= 0 and refunded_total <= total),
  cash_received bigint,
  change_due bigint,
  -- QRIS is checked by a person in GoPay Business; this records who and when.
  qris_verified_by uuid references public.profiles (id),
  qris_verified_at timestamptz,
  qris_reference text check (char_length(qris_reference) <= 80),
  cancelled_by uuid references public.profiles (id),
  cancelled_at timestamptz,
  cancel_reason text,
  idempotency_key uuid not null unique,
  request_hash text not null,
  created_at timestamptz not null default now(),
  constraint cash_fields check (payment_method <> 'cash' or (cash_received >= total and change_due = cash_received - total)),
  constraint qris_fields check (payment_method <> 'qris' or (qris_verified_by is not null and qris_verified_at is not null)),
  constraint cancel_fields check (status <> 'cancelled' or (cancelled_by is not null and cancelled_at is not null and cancel_reason is not null))
);
create index transactions_event_idx on public.transactions (event_id, created_at desc);
create index transactions_cashier_idx on public.transactions (cashier_id, created_at desc);
create index transactions_created_idx on public.transactions (created_at desc);

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  product_id uuid not null references public.products (id) on delete restrict,
  product_name text not null,
  product_sku text not null,
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price >= 0),
  unit_cost numeric(14, 4) not null check (unit_cost >= 0), -- HPP snapshot at time of sale
  refunded_quantity integer not null default 0 check (refunded_quantity between 0 and quantity),
  line_total bigint generated always as (quantity * unit_price) stored,
  unique (transaction_id, product_id)
);
create index transaction_items_product_idx on public.transaction_items (product_id);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  event_id uuid not null references public.events (id) on delete restrict,
  amount bigint not null check (amount >= 0),
  reason text not null,
  refunded_by uuid not null references public.profiles (id),
  refunded_by_name text not null,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now()
);
create index refunds_transaction_idx on public.refunds (transaction_id);
create index refunds_event_idx on public.refunds (event_id);

create table public.refund_items (
  id uuid primary key default gen_random_uuid(),
  refund_id uuid not null references public.refunds (id) on delete restrict,
  transaction_item_id uuid not null references public.transaction_items (id) on delete restrict,
  quantity integer not null check (quantity > 0),
  restocked boolean not null,
  unique (refund_id, transaction_item_id)
);
create index refund_items_item_idx on public.refund_items (transaction_item_id);

alter table public.stock_movements
  add constraint stock_movements_transaction_fk foreign key (transaction_id)
  references public.transactions (id) on delete restrict;
create index stock_movements_transaction_idx on public.stock_movements (transaction_id);

-- Confirm a sale: one database transaction that records payment, snapshots
-- price and HPP, and deducts stock. Safe to retry with the same key.
create or replace function public.create_sale(
  p_idempotency_key uuid,
  p_event_id uuid,
  p_payment_method public.payment_method,
  p_items jsonb,               -- [{"product_id": uuid, "quantity": int}]
  p_expected_total bigint,     -- what the cashier saw on screen
  p_cash_received bigint default null,
  p_qris_verified boolean default false,
  p_qris_reference text default null
) returns table (transaction_id uuid, transaction_code text, transaction_total bigint, change_amount bigint, replayed boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_actor public.profiles := private.require_staff();
  v_hash text; v_id uuid; v_code text; v_total bigint := 0; v_existing public.transactions;
  v_line record; v_cost numeric; v_count integer; v_event_status public.event_status;
begin
  if p_idempotency_key is null or p_event_id is null or p_payment_method is null
     or p_expected_total is null or p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'INVALID_INPUT';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer)
    where i.product_id is null or i.quantity is null or i.quantity not between 1 and 1000
  ) then raise exception 'INVALID_INPUT'; end if;

  select md5(p_event_id::text || p_payment_method::text || v_actor.id::text || p_expected_total::text
             || string_agg(l.product_id::text || ':' || l.qty::text, ',' order by l.product_id))
    into v_hash
    from (select i.product_id, sum(i.quantity) as qty
            from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer) group by 1) l;

  -- Two identical requests at once: the second blocks on this lock, then replays.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into v_existing from public.transactions t where t.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.request_hash <> v_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return query select v_existing.id, v_existing.code, v_existing.total, v_existing.change_due, true;
    return;
  end if;

  -- Share lock: the event cannot be closed halfway through this sale.
  select e.status into v_event_status from public.events e where e.id = p_event_id for share;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if v_event_status <> 'active' then raise exception 'EVENT_NOT_ACTIVE'; end if;

  -- Lock stock in a fixed order so concurrent carts cannot deadlock.
  perform 1 from public.product_stock s
    where s.product_id in (select i.product_id from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer))
    order by s.product_id for update;

  -- Prices come from the database, never from the client.
  select count(*), coalesce(sum(p.price * l.qty), 0) into v_count, v_total
    from (select i.product_id, sum(i.quantity) as qty
            from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer) group by 1) l
    join public.products p on p.id = l.product_id and p.status <> 'archived';
  if v_count <> (select count(distinct i.product_id) from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer)) then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;
  if v_total <> p_expected_total then raise exception 'PRICE_CHANGED'; end if;

  if p_payment_method = 'cash' and (p_cash_received is null or p_cash_received < v_total) then
    raise exception 'INSUFFICIENT_CASH';
  end if;
  if p_payment_method = 'qris' and p_qris_verified is not true then
    raise exception 'QRIS_NOT_VERIFIED';
  end if;

  v_code := 'TRK-' || to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD') || '-'
            || lpad(nextval('public.transaction_number_seq')::text, 5, '0');
  insert into public.transactions
    (code, event_id, cashier_id, cashier_name, payment_method, total, cash_received, change_due,
     qris_verified_by, qris_verified_at, qris_reference, idempotency_key, request_hash)
  values
    (v_code, p_event_id, v_actor.id, coalesce(nullif(v_actor.full_name, ''), v_actor.email), p_payment_method, v_total,
     case when p_payment_method = 'cash' then p_cash_received end,
     case when p_payment_method = 'cash' then p_cash_received - v_total end,
     case when p_payment_method = 'qris' then v_actor.id end,
     case when p_payment_method = 'qris' then now() end,
     case when p_payment_method = 'qris' then nullif(left(trim(p_qris_reference), 80), '') end,
     p_idempotency_key, v_hash)
  returning id into v_id;

  for v_line in
    select p.id, p.name, p.sku, p.price, l.qty::integer as qty
      from (select i.product_id, sum(i.quantity) as qty
              from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer) group by 1) l
      join public.products p on p.id = l.product_id
     order by p.id
  loop
    v_cost := private.move_stock(v_line.id, 'sale', -v_line.qty, null, v_code, v_id, v_actor.id);
    insert into public.transaction_items
      (transaction_id, product_id, product_name, product_sku, quantity, unit_price, unit_cost)
    values (v_id, v_line.id, v_line.name, v_line.sku, v_line.qty, v_line.price, v_cost);
  end loop;

  return query select v_id, v_code, v_total,
    case when p_payment_method = 'cash' then p_cash_received - v_total end, false;
end $$;

-- Cancel an entire sale (mistake at the till). Returns every unit at its
-- original HPP. Kept on record with who, when and why.
create or replace function public.cancel_sale(p_transaction_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor public.profiles := private.require_staff();
  v_tx public.transactions; v_item record;
begin
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then raise exception 'TRANSACTION_NOT_FOUND'; end if;
  if v_actor.role <> 'owner' and not (
    v_tx.cashier_id = v_actor.id
    and (v_tx.created_at at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date
    and (select s.staff_can_cancel_own from public.business_settings s)
  ) then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;
  if v_tx.status = 'cancelled' then return; end if; -- retry-safe
  if v_tx.status <> 'completed' then raise exception 'ALREADY_REFUNDED'; end if;

  for v_item in select * from public.transaction_items where transaction_id = v_tx.id order by product_id loop
    perform private.move_stock(v_item.product_id, 'cancel_return', v_item.quantity, v_item.unit_cost, v_tx.code, v_tx.id, v_actor.id);
  end loop;
  update public.transactions
     set status = 'cancelled', cancelled_by = v_actor.id, cancelled_at = now(), cancel_reason = left(trim(p_reason), 300)
   where id = v_tx.id;
end $$;

-- Refund some or all units. Restocked units return at their original HPP;
-- units not restocked (e.g. damaged) stay in COGS as a loss.
create or replace function public.refund_sale(
  p_transaction_id uuid, p_items jsonb, -- [{"item_id": uuid, "quantity": int, "restock": bool}]
  p_reason text, p_idempotency_key uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor public.profiles := private.require_owner();
  v_tx public.transactions; v_line record; v_refund uuid; v_amount bigint := 0;
begin
  if p_idempotency_key is null or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'INVALID_INPUT';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then raise exception 'TRANSACTION_NOT_FOUND'; end if;
  if exists (select 1 from public.refunds where idempotency_key = p_idempotency_key) then return; end if;
  if v_tx.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;

  insert into public.refunds (transaction_id, event_id, amount, reason, refunded_by, refunded_by_name, idempotency_key)
  values (v_tx.id, v_tx.event_id, 0, left(trim(p_reason), 300), v_actor.id,
          coalesce(nullif(v_actor.full_name, ''), v_actor.email), p_idempotency_key)
  returning id into v_refund;

  for v_line in
    select r.item_id, r.quantity, coalesce(r.restock, false) as restock,
           ti.id, ti.product_id, ti.unit_price, ti.unit_cost, ti.quantity - ti.refunded_quantity as remaining
      from jsonb_to_recordset(p_items) as r(item_id uuid, quantity integer, restock boolean)
      left join public.transaction_items ti on ti.id = r.item_id and ti.transaction_id = v_tx.id
     order by ti.product_id
  loop
    if v_line.id is null or v_line.quantity is null or v_line.quantity < 1 then raise exception 'INVALID_INPUT'; end if;
    if v_line.quantity > v_line.remaining then raise exception 'REFUND_EXCEEDS_SOLD'; end if;
    insert into public.refund_items (refund_id, transaction_item_id, quantity, restocked)
    values (v_refund, v_line.id, v_line.quantity, v_line.restock);
    update public.transaction_items set refunded_quantity = refunded_quantity + v_line.quantity where id = v_line.id;
    if v_line.restock then
      perform private.move_stock(v_line.product_id, 'refund_return', v_line.quantity, v_line.unit_cost, v_tx.code, v_tx.id, v_actor.id);
    end if;
    v_amount := v_amount + v_line.quantity * v_line.unit_price;
  end loop;

  update public.refunds set amount = v_amount where id = v_refund;
  update public.transactions
     set refunded_total = refunded_total + v_amount,
         status = case when exists (select 1 from public.transaction_items ti
                                     where ti.transaction_id = v_tx.id and ti.refunded_quantity < ti.quantity)
                       then 'partially_refunded'::public.transaction_status else 'refunded'::public.transaction_status end
   where id = v_tx.id;
end $$;

-- Owner-only read of the HPP snapshots for one sale.
create or replace function public.get_sale_costs(p_transaction_id uuid)
returns table (item_id uuid, unit_cost numeric) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query select ti.id, ti.unit_cost from public.transaction_items ti where ti.transaction_id = p_transaction_id;
end $$;

grant execute on function
  public.create_sale(uuid, uuid, public.payment_method, jsonb, bigint, bigint, boolean, text),
  public.cancel_sale(uuid, text),
  public.refund_sale(uuid, jsonb, text, uuid),
  public.get_sale_costs(uuid) to authenticated;

alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;
alter table public.refunds enable row level security;
alter table public.refund_items enable row level security;

grant select on public.transactions, public.refunds, public.refund_items to authenticated;
-- unit_cost deliberately omitted: margins are not for staff eyes.
grant select (id, transaction_id, product_id, product_name, product_sku, quantity, unit_price, refunded_quantity, line_total)
  on public.transaction_items to authenticated;

create policy "Owner reads all sales, staff their own" on public.transactions for select to authenticated
  using ((select private.is_owner()) or (cashier_id = (select auth.uid()) and (select private.is_staff())));
create policy "Items follow transaction visibility" on public.transaction_items for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));
create policy "Refunds follow transaction visibility" on public.refunds for select to authenticated
  using (exists (select 1 from public.transactions t where t.id = transaction_id));
create policy "Refund items follow refund visibility" on public.refund_items for select to authenticated
  using (exists (select 1 from public.refunds r where r.id = refund_id));
