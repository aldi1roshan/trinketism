-- Photos for each character's collection. The first one is the card on the website.
-- Credit columns are only filled for licensed photos by other people, which must name their source.
create table public.character_images (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id) on delete cascade,
  -- "characters/..." is a file in the catalog bucket; "/photos/..." ships with the website.
  path text not null unique check (path ~ '^(characters/|/photos/)' and length(path) <= 200),
  alt text not null default '' check (length(alt) <= 200),
  sort_order integer not null default 0,
  credit_author text check (length(credit_author) between 1 and 200),
  credit_license text check (length(credit_license) between 1 and 80),
  credit_license_url text check (credit_license_url ~ '^https://'),
  credit_source_url text check (credit_source_url ~ '^https://'),
  created_at timestamptz not null default now(),
  constraint credit_is_complete check (num_nulls(credit_author, credit_license, credit_license_url, credit_source_url) in (0, 4))
);
create index character_images_character_idx on public.character_images (character_id, sort_order);

alter table public.character_images enable row level security;
revoke all on public.character_images from anon, authenticated;
grant select on public.character_images to anon, authenticated;
grant insert, update, delete on public.character_images to authenticated;
create policy "Anyone reads character images" on public.character_images for select to anon, authenticated using (true);
create policy "Owner inserts character images" on public.character_images for insert to authenticated with check ((select private.is_owner()));
create policy "Owner updates character images" on public.character_images for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "Owner deletes character images" on public.character_images for delete to authenticated using ((select private.is_owner()));

insert into public.character_images (character_id, path)
  select id, image_path from public.characters where image_path is not null
  on conflict (path) do nothing;
comment on column public.characters.image_path is 'Replaced by public.character_images. Kept so nothing is lost; no longer read.';
