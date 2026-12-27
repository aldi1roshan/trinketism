-- DEMO DATA FOR LOCAL DEVELOPMENT ONLY.
-- `supabase db reset` loads this into the local stack. `supabase db push` never
-- sends it to a hosted project. Nothing here is a real Trinketism record.
insert into public.products (sku, name, slug, description, price, character_id, category_id, availability, preorder_note, status, is_featured)
select d.sku, d.name, d.slug, 'Demo product for local development. Replace with a real description.', d.price,
       (select id from public.characters where slug = d.ch), (select id from public.categories where slug = d.ca),
       d.av::public.product_availability, d.note, d.st::public.product_status, d.feat
from (values
  ('DEMO-01', 'Demo plush, sitting 20 cm', 'demo-plush-sitting', 285000, 'chiikawa', 'plushies', 'ready_stock', null, 'published', true),
  ('DEMO-02', 'Demo acrylic keychain', 'demo-acrylic-keychain', 65000, 'snoopy', 'keychains', 'ready_stock', null, 'published', true),
  ('DEMO-03', 'Demo capsule figure, series 1', 'demo-capsule-figure', 45000, 'kirby', 'gachapon', 'ready_stock', null, 'published', true),
  ('DEMO-04', 'Demo drawstring pouch', 'demo-drawstring-pouch', 95000, 'miffy', 'pouches', 'pre_order', 'Demo: arrives about 4 weeks after closing', 'published', true),
  ('DEMO-05', 'Demo sticker and memo set', 'demo-sticker-memo-set', 38000, 'sanrio', 'stationery', 'ready_stock', null, 'published', false),
  ('DEMO-06', 'Demo canvas tote', 'demo-canvas-tote', 165000, 'moomin', 'bags', 'pre_order', null, 'published', false),
  ('DEMO-07', 'Demo phone charm', 'demo-phone-charm', 55000, 'tamagotchi', 'charms', 'ready_stock', null, 'published', false),
  ('DEMO-08', 'Demo mini figure set', 'demo-mini-figure-set', 120000, 'peko-chan', 'mini-figures', 'ready_stock', null, 'published', false),
  ('DEMO-09', 'Demo vintage doll', 'demo-vintage-doll', 420000, 'peko-chan', 'dolls', 'ready_stock', null, 'published', false),
  ('DEMO-10', 'Demo hair clip pair', 'demo-hair-clip-pair', 48000, 'sanrio', 'accessories', 'ready_stock', null, 'draft', false)
) as d (sku, name, slug, price, ch, ca, av, note, st, feat);

insert into public.events (name, location, booth, starts_on, ends_on, status, is_public) values
  ('Demo Weekend Bazaar', 'Demo Hall, Jakarta', 'A-12', current_date, current_date + 1, 'active', true),
  ('Demo Collectors Market', 'Demo Convention Center, Bandung', null, current_date + 21, current_date + 23, 'planned', true);

do $$
declare p record;
begin
  for p in select id, price, row_number() over (order by sku) as n from public.products where sku not in ('DEMO-04', 'DEMO-06', 'DEMO-09') loop
    perform private.move_stock(p.id, 'receive', (4 + p.n * 3)::integer, round(p.price * 0.55), 'Demo opening stock', null, null);
  end loop;
end $$;

update public.business_settings set whatsapp_number = '6280000000000', instagram_handle = 'demo_handle';
