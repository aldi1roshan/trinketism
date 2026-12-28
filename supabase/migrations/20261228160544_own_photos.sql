-- Trinketism's own product photos replace the licensed example photos.
-- Tamagotchi and Peko-chan become Rilakkuma and Hamtaro. "Other friends" keeps its example photo.
update public.characters set name = 'Rilakkuma', slug = 'rilakkuma' where slug = 'tamagotchi';
update public.characters set name = 'Hamtaro', slug = 'hamtaro' where slug = 'peko-chan';

delete from public.character_images where path in (
  '/photos/characters/chiikawa-mochi-sweets.jpg', '/photos/characters/snoopy-town-shop.jpg',
  '/photos/characters/kirby-cafe-goods.jpg', '/photos/characters/waddle-dee-plush.jpg',
  '/photos/characters/tamagotchi-connection-yellow.jpg', '/photos/characters/tamagotchi-rainbow.jpg',
  '/photos/characters/tamagotchi-connection-orange.jpg', '/photos/characters/miffy-shop-window.jpg',
  '/photos/characters/moomin-fur-toys.jpg', '/photos/characters/moomin-mug.jpg',
  '/photos/characters/hello-kitty-doll.jpg', '/photos/characters/hello-kitty-capsules.jpg',
  '/photos/characters/peko-chan-shop-doll.jpg'
);

insert into public.character_images (character_id, path, alt, sort_order)
select c.id, '/photos/characters/' || v.file || '.jpg', v.alt, v.sort_order
from (values
  ('chiikawa', 'chiikawa-hachiware-plush', 'Hachiware and Chiikawa plush mascots', 1),
  ('chiikawa', 'chiikawa-pita-rest-magnet', 'Hachiware Pita Rest plush magnet on its box', 2),
  ('snoopy', 'snoopy-plush-keychains', 'Snoopy plush keychains in different outfits', 1),
  ('snoopy', 'snoopy-plush-collection', 'Snoopy and Woodstock plush keychains spread out', 2),
  ('kirby', 'kirby-30th-anniversary-plush', 'Kirby 30th Anniversary plush mascots', 1),
  ('kirby', 'kirby-plush-collection', 'Five Kirby 30th Anniversary plush mascots', 2),
  ('rilakkuma', 'rilakkuma-plush-mascots', 'Rilakkuma plush mascots and pouches', 1),
  ('rilakkuma', 'rilakkuma-collection', 'Rilakkuma pouches, plush mascots and charms', 2),
  ('miffy', 'miffy-plush-trio', 'Miffy plush toys, one holding a yellow bear', 1),
  ('miffy', 'miffy-boris-plush-collection', 'Miffy and Boris plush toys', 2),
  ('moomin', 'moomin-plush-keychains', 'Moomin, Snufkin and Little My plush keychains', 1),
  ('moomin', 'moomin-collection', 'Moomin plush toys and keychains in a circle', 2),
  ('sanrio', 'hello-kitty-plush-keychains', 'Three Hello Kitty plush keychains', 1),
  ('sanrio', 'hello-kitty-keychain-set', 'Hello Kitty keychains in red, leopard and navy outfits', 2),
  ('hamtaro', 'hamtaro-plush', 'Hamtaro plush toys, pouches and figures', 1),
  ('hamtaro', 'hamtaro-collection', 'Hamtaro plush toys, pouches, keychains and mini figures', 2)
) as v (slug, file, alt, sort_order)
join public.characters c on c.slug = v.slug
on conflict (path) do nothing;
