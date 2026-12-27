-- In-app notifications, written by triggers so no code path can forget them.

create table public.notifications (
  id bigint generated always as identity primary key,
  type text not null check (type in ('low_stock', 'out_of_stock', 'sale_cancelled', 'sale_refunded')),
  title text not null,
  body text not null default '',
  link text,
  owner_only boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_created_idx on public.notifications (created_at desc);

create table public.notification_reads (
  notification_id bigint not null references public.notifications (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);
create index notification_reads_user_idx on public.notification_reads (user_id);

-- Fires only when stock crosses a line, not on every sale below it.
create or replace function private.notify_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if new.on_hand >= old.on_hand then return new; end if;
  select name into v_name from public.products where id = new.product_id;
  if new.on_hand = 0 then
    insert into public.notifications (type, title, body, link)
    values ('out_of_stock', v_name || ' is sold out', 'The last unit has left central stock.', '/dashboard/inventory?stock=out');
  elsif new.on_hand <= new.low_stock_threshold and old.on_hand > new.low_stock_threshold then
    insert into public.notifications (type, title, body, link)
    values ('low_stock', v_name || ' is running low', new.on_hand || ' left in central stock.', '/dashboard/inventory?stock=low');
  end if;
  return new;
end $$;
create trigger product_stock_notify after update of on_hand on public.product_stock
  for each row execute function private.notify_stock();

create or replace function private.notify_sale_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    insert into public.notifications (type, title, body, link, owner_only)
    values ('sale_cancelled', new.code || ' was cancelled', new.cancel_reason, '/dashboard/transactions/' || new.id, true);
  elsif new.refunded_total > old.refunded_total then
    insert into public.notifications (type, title, body, link, owner_only)
    values ('sale_refunded', new.code || ' was refunded',
            'Rp ' || replace(to_char(new.refunded_total - old.refunded_total, 'FM999,999,999,999'), ',', '.') || ' returned to the customer.',
            '/dashboard/transactions/' || new.id, true);
  end if;
  return new;
end $$;
create trigger transactions_notify after update on public.transactions
  for each row execute function private.notify_sale_change();

create or replace function public.mark_all_notifications_read()
returns void language sql security invoker set search_path = '' as $$
  insert into public.notification_reads (notification_id, user_id)
  select n.id, auth.uid() from public.notifications n
  on conflict do nothing;
$$;
grant execute on function public.mark_all_notifications_read() to authenticated;

create or replace function public.count_unread_notifications()
returns integer language sql stable security invoker set search_path = '' as $$
  select count(*)::integer from public.notifications n
  where not exists (select 1 from public.notification_reads r where r.notification_id = n.id and r.user_id = auth.uid());
$$;
grant execute on function public.count_unread_notifications() to authenticated;

alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
grant select on public.notifications to authenticated;
grant select on public.notification_reads to authenticated;
grant insert (notification_id, user_id) on public.notification_reads to authenticated;
create policy "Staff read notifications" on public.notifications for select to authenticated
  using ((select private.is_staff()) and (not owner_only or (select private.is_owner())));
create policy "Users read own receipts" on public.notification_reads for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users mark as read" on public.notification_reads for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_staff()));
