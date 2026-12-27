-- Owner reports. One ledger view defines revenue and COGS; every report sums it,
-- so the overview, reports and event pages can never disagree.
--
-- * Cancelled sales never count.
-- * A refund counts on the day it was made, as negative revenue. Restocked units
--   reverse their COGS; unsellable units do not.

create view private.sales_ledger as
  select t.id as transaction_id, t.event_id, t.payment_method, t.created_at,
         ti.product_id, ti.quantity, ti.line_total as revenue,
         ti.quantity * ti.unit_cost as cogs, false as is_refund
    from public.transactions t
    join public.transaction_items ti on ti.transaction_id = t.id
   where t.status <> 'cancelled'
  union all
  select r.transaction_id, r.event_id, t.payment_method, r.created_at,
         ti.product_id, -ri.quantity, -(ri.quantity * ti.unit_price),
         case when ri.restocked then -(ri.quantity * ti.unit_cost) else 0 end, true
    from public.refunds r
    join public.transactions t on t.id = r.transaction_id
    join public.refund_items ri on ri.refund_id = r.id
    join public.transaction_items ti on ti.id = ri.transaction_item_id;

create or replace function private.jakarta_date(ts timestamptz)
returns date language sql immutable set search_path = '' as $$ select (ts at time zone 'Asia/Jakarta')::date $$;

create or replace function public.report_summary(p_from date, p_to date, p_event_id uuid default null)
returns table (
  gross_sales bigint, refunds bigint, revenue bigint, cogs bigint, gross_profit bigint, expenses bigint, net_profit bigint,
  transactions bigint, units_sold bigint, cash_revenue bigint, qris_revenue bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query
  with l as (
    select * from private.sales_ledger s
     where (p_from is null or private.jakarta_date(s.created_at) >= p_from)
       and (p_to is null or private.jakarta_date(s.created_at) <= p_to)
       and (p_event_id is null or s.event_id = p_event_id)
  ), a as (
    select coalesce(sum(l.revenue) filter (where not l.is_refund), 0)::bigint as gross,
           coalesce(-sum(l.revenue) filter (where l.is_refund), 0)::bigint as refunded,
           coalesce(sum(l.revenue), 0)::bigint as rev,
           coalesce(round(sum(l.cogs)), 0)::bigint as cost,
           count(distinct l.transaction_id) filter (where not l.is_refund) as tx,
           coalesce(sum(l.quantity), 0)::bigint as units,
           coalesce(sum(l.revenue) filter (where l.payment_method = 'cash'), 0)::bigint as cash,
           coalesce(sum(l.revenue) filter (where l.payment_method = 'qris'), 0)::bigint as qris
      from l
  ), e as (
    select coalesce(sum(x.amount), 0)::bigint as spent from public.event_expenses x
     where (p_from is null or x.spent_on >= p_from) and (p_to is null or x.spent_on <= p_to)
       and (p_event_id is null or x.event_id = p_event_id)
  )
  select a.gross, a.refunded, a.rev, a.cost, a.rev - a.cost, e.spent, a.rev - a.cost - e.spent,
         a.tx, a.units, a.cash, a.qris from a, e;
end $$;

create or replace function public.report_daily(p_from date, p_to date, p_event_id uuid default null)
returns table (day date, revenue bigint, gross_profit bigint, transactions bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  if p_to - p_from > 400 then raise exception 'INVALID_INPUT'; end if;
  return query
  select d::date, coalesce(sum(s.revenue), 0)::bigint, coalesce(round(sum(s.revenue - s.cogs)), 0)::bigint,
         count(distinct s.transaction_id) filter (where not s.is_refund)
    from generate_series(p_from, p_to, interval '1 day') d
    left join private.sales_ledger s on private.jakarta_date(s.created_at) = d::date
         and (p_event_id is null or s.event_id = p_event_id)
   group by 1 order by 1;
end $$;

create or replace function public.report_breakdown(p_dimension text, p_from date, p_to date, p_event_id uuid default null)
returns table (label text, units bigint, revenue bigint, cogs bigint, gross_profit bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  if p_dimension not in ('product', 'character', 'category') then raise exception 'INVALID_INPUT'; end if;
  return query
  select case p_dimension when 'product' then p.name when 'character' then coalesce(ch.name, 'No character') else ca.name end,
         sum(s.quantity)::bigint, sum(s.revenue)::bigint, round(sum(s.cogs))::bigint, round(sum(s.revenue - s.cogs))::bigint
    from private.sales_ledger s
    join public.products p on p.id = s.product_id
    left join public.characters ch on ch.id = p.character_id
    join public.categories ca on ca.id = p.category_id
   where (p_from is null or private.jakarta_date(s.created_at) >= p_from)
     and (p_to is null or private.jakarta_date(s.created_at) <= p_to)
     and (p_event_id is null or s.event_id = p_event_id)
   group by case when p_dimension = 'product' then p.id end, 1
   order by 3 desc limit 50;
end $$;

-- Lifetime profit per event: Revenue - COGS - Event expenses.
create or replace function public.report_events()
returns table (event_id uuid, revenue bigint, cogs bigint, expenses bigint, net_profit bigint, transactions bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query
  with s as (
    select l.event_id as eid, sum(l.revenue)::bigint as rev, round(sum(l.cogs))::bigint as cost,
           count(distinct l.transaction_id) filter (where not l.is_refund) as tx
      from private.sales_ledger l group by 1
  ), x as (select ee.event_id as eid, sum(ee.amount)::bigint as spent from public.event_expenses ee group by 1)
  select e.id, coalesce(s.rev, 0), coalesce(s.cost, 0), coalesce(x.spent, 0),
         coalesce(s.rev, 0) - coalesce(s.cost, 0) - coalesce(x.spent, 0), coalesce(s.tx, 0)
    from public.events e left join s on s.eid = e.id left join x on x.eid = e.id
   where e.status <> 'cancelled' or s.eid is not null or x.eid is not null;
end $$;

create or replace function public.report_inventory_value()
returns table (units bigint, cost_value bigint, retail_value bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query
  select coalesce(sum(s.on_hand), 0)::bigint, coalesce(round(sum(s.on_hand * c.avg_cost)), 0)::bigint,
         coalesce(sum(s.on_hand * p.price), 0)::bigint
    from public.product_stock s
    join public.product_costs c on c.product_id = s.product_id
    join public.products p on p.id = s.product_id;
end $$;

grant execute on function
  public.report_summary(date, date, uuid), public.report_daily(date, date, uuid),
  public.report_breakdown(text, date, date, uuid), public.report_events(), public.report_inventory_value()
  to authenticated;
