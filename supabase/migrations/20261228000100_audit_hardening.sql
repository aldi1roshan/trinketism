-- Fixes from the functional audit.

-- 1. Function privileges -----------------------------------------------------
-- Postgres lets everyone execute new functions, and a per-schema default
-- privilege cannot take that away, so the earlier migrations did not lock these
-- down. The private schema is not exposed by the API and every public function
-- checks the caller, so this was not reachable; now it is not possible either.
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function private.is_staff(), private.is_owner() to anon, authenticated; -- used by RLS policies

revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- 2. Retry keys must match the whole request ----------------------------------
-- Before: editing the cost (or a refund's items) after a lost response and
-- sending again was accepted but ignored. Now it is reported.
drop function private.stock_key_used(uuid, uuid, integer);
create function private.stock_key_used(
  p_key uuid, p_product_id uuid, p_type public.stock_movement_type, p_quantity integer, p_unit_cost numeric
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v public.stock_movements;
begin
  select * into v from public.stock_movements where idempotency_key = p_key;
  if not found then return false; end if;
  if v.product_id <> p_product_id or v.type <> p_type or v.quantity <> p_quantity
     or (p_unit_cost is not null and v.unit_cost <> round(p_unit_cost, 4)) then
    raise exception 'IDEMPOTENCY_CONFLICT';
  end if;
  return true;
end $$;
revoke execute on function private.stock_key_used(uuid, uuid, public.stock_movement_type, integer, numeric) from public;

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
  if private.stock_key_used(p_idempotency_key, p_product_id, 'receive', p_quantity, p_unit_cost) then return; end if;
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
  if private.stock_key_used(p_idempotency_key, p_product_id, 'adjustment', p_quantity, null) then return; end if;
  perform private.move_stock(p_product_id, 'adjustment', p_quantity, null, left(trim(p_note), 300), null, v_actor.id, p_idempotency_key);
end $$;

alter table public.refunds add column request_hash text;

create or replace function public.refund_sale(
  p_transaction_id uuid, p_items jsonb, -- [{"item_id": uuid, "quantity": int, "restock": bool}]
  p_reason text, p_idempotency_key uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor public.profiles := private.require_owner();
  v_tx public.transactions; v_line record; v_refund uuid; v_amount bigint := 0;
  v_hash text; v_existing public.refunds;
begin
  if p_idempotency_key is null or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'INVALID_INPUT';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select md5(p_transaction_id::text || string_agg(concat_ws(':', r.item_id, r.quantity, coalesce(r.restock, false)), ',' order by r.item_id, r.quantity, r.restock))
    into v_hash from jsonb_to_recordset(p_items) as r(item_id uuid, quantity integer, restock boolean);

  select * into v_tx from public.transactions where id = p_transaction_id for update;
  if not found then raise exception 'TRANSACTION_NOT_FOUND'; end if;
  select * into v_existing from public.refunds where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.transaction_id <> p_transaction_id or v_existing.request_hash is distinct from v_hash then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return;
  end if;
  if v_tx.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;

  insert into public.refunds (transaction_id, event_id, amount, reason, refunded_by, refunded_by_name, idempotency_key, request_hash)
  values (v_tx.id, v_tx.event_id, 0, left(trim(p_reason), 300), v_actor.id,
          coalesce(nullif(v_actor.full_name, ''), v_actor.email), p_idempotency_key, v_hash)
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

-- The form's retry key becomes the expense id, so a resend cannot add it twice.
grant insert (id) on public.event_expenses to authenticated;

-- 3. An event with sales cannot be cancelled ----------------------------------
-- Was only checked by the app. create_sale holds a share lock on the event, so
-- this update waits for a sale in progress and then sees it.
create function private.guard_event_cancel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.transactions t where t.event_id = new.id and t.status <> 'cancelled') then
    raise exception 'EVENT_HAS_SALES';
  end if;
  return new;
end $$;
revoke execute on function private.guard_event_cancel() from public;
create trigger events_guard_cancel before update of status on public.events
  for each row when (new.status = 'cancelled' and old.status <> 'cancelled')
  execute function private.guard_event_cancel();

-- 4. Reports ------------------------------------------------------------------
-- Was cut off at 50 rows, so a larger event's "Products sold" did not add up.
create or replace function public.report_breakdown(p_dimension text, p_from date, p_to date, p_event_id uuid default null)
returns table (label text, units bigint, revenue bigint, cogs bigint, gross_profit bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  if p_dimension not in ('product', 'character', 'category') then raise exception 'INVALID_INPUT'; end if;
  return query
  select case p_dimension when 'product' then p.name when 'character' then coalesce(ch.name, 'No character') else ca.name end,
         sum(s.quantity)::bigint, sum(s.revenue)::bigint, round(sum(s.cogs))::bigint,
         sum(s.revenue)::bigint - round(sum(s.cogs))::bigint
    from private.sales_ledger s
    join public.products p on p.id = s.product_id
    left join public.characters ch on ch.id = p.character_id
    join public.categories ca on ca.id = p.category_id
   where (p_from is null or private.jakarta_date(s.created_at) >= p_from)
     and (p_to is null or private.jakarta_date(s.created_at) <= p_to)
     and (p_event_id is null or s.event_id = p_event_id)
   group by case when p_dimension = 'product' then p.id end, 1
   order by 3 desc, 1 limit 1000;
end $$;

-- 5. Foreign keys without an index --------------------------------------------
create index refunds_refunded_by_idx on public.refunds (refunded_by);
create index transactions_cancelled_by_idx on public.transactions (cancelled_by) where cancelled_by is not null;
create index transactions_qris_verified_by_idx on public.transactions (qris_verified_by) where qris_verified_by is not null;
