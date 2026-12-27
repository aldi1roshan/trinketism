-- Catalog: characters, categories, products, images, plus business settings.

create type public.product_status as enum ('draft', 'published', 'archived');
create type public.product_availability as enum ('ready_stock', 'pre_order');

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  image_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (char_length(sku) between 1 and 40),
  name text not null check (char_length(name) between 2 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 4000),
  price bigint not null check (price >= 0 and price <= 1000000000), -- whole rupiah
  character_id uuid references public.characters (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  availability public.product_availability not null default 'ready_stock',
  preorder_note text check (char_length(preorder_note) <= 200),
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  -- Public-safe projection of stock, maintained by the inventory layer.
  in_stock boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_character_idx on public.products (character_id);
create index products_category_idx on public.products (category_id);
create index products_published_idx on public.products (published_at desc) where status = 'published';

create trigger products_touch before update on public.products
  for each row execute function private.touch_updated_at();

create or replace function private.set_published_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger products_published_at before insert or update of status on public.products
  for each row execute function private.set_published_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null unique,
  alt text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- Singleton row: exactly one set of business settings.
create table public.business_settings (
  id boolean primary key default true check (id),
  whatsapp_number text check (whatsapp_number ~ '^[1-9][0-9]{7,14}$'),
  whatsapp_template text not null
    default 'Hi Trinketism! I''m interested in {product} ({price}). Is it available? {url}'
    check (char_length(whatsapp_template) between 1 and 500),
  instagram_handle text check (instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'),
  qris_image_path text,
  qris_merchant_name text check (char_length(qris_merchant_name) <= 80),
  receipt_footer text not null default 'Thank you for shopping with Trinketism!'
    check (char_length(receipt_footer) <= 200),
  staff_can_cancel_own boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.business_settings default values;
create trigger business_settings_touch before update on public.business_settings
  for each row execute function private.touch_updated_at();

-- RLS -----------------------------------------------------------------------
alter table public.characters enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.business_settings enable row level security;

grant select on public.characters, public.categories, public.product_images to anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.characters, public.categories, public.product_images to authenticated;
-- in_stock / published_at are system-maintained, so they are not writable by clients.
grant insert (sku, name, slug, description, price, character_id, category_id, availability, preorder_note, status, is_featured),
      update (sku, name, slug, description, price, character_id, category_id, availability, preorder_note, status, is_featured),
      delete on public.products to authenticated;

create policy "Anyone reads characters" on public.characters for select to anon, authenticated using (true);
create policy "Owner inserts characters" on public.characters for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates characters" on public.characters for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes characters" on public.characters for delete to authenticated using ((select private.is_owner()));

create policy "Anyone reads categories" on public.categories for select to anon, authenticated using (true);
create policy "Owner inserts categories" on public.categories for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates categories" on public.categories for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes categories" on public.categories for delete to authenticated using ((select private.is_owner()));

create policy "Public reads published, staff read all" on public.products for select to anon, authenticated
  using (status = 'published' or (select private.is_staff()));
create policy "Owner inserts products" on public.products for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates products" on public.products for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes products" on public.products for delete to authenticated using ((select private.is_owner()));

create policy "Images follow product visibility" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "Owner inserts images" on public.product_images for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates images" on public.product_images for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes images" on public.product_images for delete to authenticated using ((select private.is_owner()));

-- Visitors only ever see the contact fields; payment settings need a staff login.
grant select (id, whatsapp_number, whatsapp_template, instagram_handle) on public.business_settings to anon;
grant select on public.business_settings to authenticated;
grant update (whatsapp_number, whatsapp_template, instagram_handle, qris_image_path, qris_merchant_name, receipt_footer, staff_can_cancel_own)
  on public.business_settings to authenticated;
create policy "Public reads contact settings" on public.business_settings for select to anon using (true);
create policy "Staff read settings" on public.business_settings for select to authenticated using ((select private.is_staff()));
create policy "Owner updates settings" on public.business_settings for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

-- Storage -------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('catalog', 'catalog', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('business', 'business', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Staff read business assets" on storage.objects for select to authenticated
  using (bucket_id in ('business', 'catalog') and (select private.is_staff()));
create policy "Owner uploads assets" on storage.objects for insert to authenticated
  with check (bucket_id in ('business', 'catalog') and (select private.is_owner()));
create policy "Owner replaces assets" on storage.objects for update to authenticated
  using (bucket_id in ('business', 'catalog') and (select private.is_owner()))
  with check (bucket_id in ('business', 'catalog') and (select private.is_owner()));
create policy "Owner removes assets" on storage.objects for delete to authenticated
  using (bucket_id in ('business', 'catalog') and (select private.is_owner()));

-- Reference data: the lines and product types Trinketism carries.
insert into public.characters (name, slug, sort_order) values
  ('Chiikawa', 'chiikawa', 10), ('Snoopy', 'snoopy', 20), ('Kirby', 'kirby', 30),
  ('Tamagotchi', 'tamagotchi', 40), ('Miffy', 'miffy', 50), ('Moomin', 'moomin', 60),
  ('Sanrio', 'sanrio', 70), ('Peko-chan', 'peko-chan', 80), ('Other friends', 'other', 90);
insert into public.categories (name, slug, sort_order) values
  ('Plushies', 'plushies', 10), ('Dolls', 'dolls', 20), ('Keychains', 'keychains', 30),
  ('Charms', 'charms', 40), ('Mini Figures', 'mini-figures', 50), ('Gachapon', 'gachapon', 60),
  ('Stationery', 'stationery', 70), ('Bags', 'bags', 80), ('Pouches', 'pouches', 90),
  ('Accessories', 'accessories', 100);
