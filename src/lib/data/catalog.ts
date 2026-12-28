import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { catalogImageUrl, isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";

/** Public, cached reads. Dashboard edits expire this tag so visitors see changes right away. */
export const CATALOG_TAG = "catalog";
export const PAGE_SIZE = 24;

export type Availability = "ready" | "preorder" | "soldout";
export type PhotoCredit = { author: string; license: string; licenseUrl: string; sourceUrl: string };
export type CatalogImage = { url: string; alt: string; credit?: PhotoCredit };
export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
  availability: Availability;
  character: string | null;
  category: string;
  categorySlug: string;
  image: CatalogImage | null;
  isDemo: boolean;
};
export type CatalogProductDetail = CatalogProduct & {
  description: string;
  preorderNote: string | null;
  characterSlug: string | null;
  images: CatalogImage[];
};
export type Facet = { id: string; name: string; slug: string };
/** The first photo is the one on the character's card. */
export type CharacterFacet = Facet & { photos: CatalogImage[] };

export const SORTS = { newest: "Newest", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as const;

const text = z.string().trim().max(80).catch("");
const filterSchema = z.object({
  q: text,
  character: text,
  category: text,
  availability: z.enum(["", "ready", "preorder"]).catch(""),
  sort: z.enum(["newest", "price-asc", "price-desc"]).catch("newest"),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});
export type CatalogFilters = z.infer<typeof filterSchema>;
export function parseCatalogFilters(params: Record<string, string | string[] | undefined>): CatalogFilters {
  const first = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return filterSchema.parse(first);
}

const COLUMNS =
  "id, sku, slug, name, price, availability, in_stock, description, preorder_note, character:characters(name, slug), category:categories!inner(name, slug), images:product_images(path, alt, sort_order)";

/** Test records use this SKU prefix. The website labels them and never offers them for sale. */
const DEMO_SKU = "DEMO-";

type Row = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  price: number;
  availability: "ready_stock" | "pre_order";
  in_stock: boolean;
  description: string;
  preorder_note: string | null;
  character: { name: string; slug: string } | null;
  category: { name: string; slug: string };
  images: { path: string; alt: string; sort_order: number }[];
};

function toDetail(row: Row): CatalogProductDetail {
  const images = [...row.images]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((image) => ({ url: catalogImageUrl(image.path), alt: image.alt || row.name }));
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    price: row.price,
    availability: row.availability === "pre_order" ? "preorder" : row.in_stock ? "ready" : "soldout",
    character: row.character?.name ?? null,
    characterSlug: row.character?.slug ?? null,
    category: row.category.name,
    categorySlug: row.category.slug,
    description: row.description,
    preorderNote: row.preorder_note,
    images,
    image: images[0] ?? null,
    isDemo: row.sku.startsWith(DEMO_SKU),
  };
}
function toCard(row: Row): CatalogProduct {
  const { id, slug, name, price, availability, character, category, categorySlug, image, isDemo } = toDetail(row);
  return { id, slug, name, price, availability, character, category, categorySlug, image, isDemo };
}

function cached() {
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
}

export async function getFacets(): Promise<{ characters: CharacterFacet[]; categories: Facet[] }> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return { characters: [], categories: [] };
  const db = createPublicClient();
  const [characters, categories, photographed] = await Promise.all([
    db.from("characters").select("id, name, slug, images:character_images(path, alt, credit_author, credit_license, credit_license_url, credit_source_url)").order("sort_order").order("name")
      .order("sort_order", { referencedTable: "character_images" }).throwOnError(),
    db.from("categories").select("id, name, slug").order("sort_order").order("name").throwOnError(),
    db.from("products").select("character_id, images:product_images!inner(path, sort_order)")
      .eq("status", "published").not("character_id", "is", null).not("sku", "like", `${DEMO_SKU}%`)
      .order("published_at", { ascending: false }).order("sort_order", { referencedTable: "product_images" })
      .limit(1, { referencedTable: "product_images" }).limit(500).throwOnError(),
  ]);
  // Without a photo of its own, a character shows the newest photographed product filed under it.
  const productPhoto = new Map<string | null, string>();
  for (const { character_id, images } of photographed.data) {
    if (images[0] && !productPhoto.has(character_id)) productPhoto.set(character_id, images[0].path);
  }
  return {
    characters: characters.data.map((c) => {
      const photos: CatalogImage[] = c.images.map((i) => ({
        url: catalogImageUrl(i.path),
        alt: i.alt || `${c.name} merchandise`,
        credit: i.credit_author && i.credit_license && i.credit_license_url && i.credit_source_url
          ? { author: i.credit_author, license: i.credit_license, licenseUrl: i.credit_license_url, sourceUrl: i.credit_source_url }
          : undefined,
      }));
      const borrowed = productPhoto.get(c.id);
      if (photos.length === 0 && borrowed) photos.push({ url: catalogImageUrl(borrowed), alt: `${c.name} merchandise` });
      return { id: c.id, name: c.name, slug: c.slug, photos };
    }),
    categories: categories.data,
  };
}

export async function getHomeProducts(): Promise<CatalogProduct[]> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return [];
  const { data } = await createPublicClient()
    .from("products")
    .select(COLUMNS)
    .eq("status", "published")
    .order("is_featured", { ascending: false })
    .order("in_stock", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(8)
    .throwOnError();
  return data.map(toCard);
}

export async function searchProducts(filters: CatalogFilters): Promise<{ products: CatalogProduct[]; total: number }> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return { products: [], total: 0 };
  const facets = await getFacets();
  let query = createPublicClient().from("products").select(COLUMNS, { count: "exact" }).eq("status", "published");

  if (filters.character) {
    const match = facets.characters.find((c) => c.slug === filters.character);
    if (!match) return { products: [], total: 0 };
    query = query.eq("character_id", match.id);
  }
  if (filters.category) {
    const match = facets.categories.find((c) => c.slug === filters.category);
    if (!match) return { products: [], total: 0 };
    query = query.eq("category_id", match.id);
  }
  if (filters.availability === "ready") query = query.eq("availability", "ready_stock").eq("in_stock", true);
  if (filters.availability === "preorder") query = query.eq("availability", "pre_order");

  // Every word must match the name, or a character/category name ("kirby pouch").
  // Only letters and digits get through, so the filter syntax cannot be broken out of.
  const words = filters.q.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 6);
  for (const word of words) {
    const matching = (list: Facet[]) =>
      list.filter((f) => f.name.toLowerCase().includes(word.toLowerCase())).map((f) => f.id);
    const clauses = [`name.ilike.%${word}%`];
    const characterIds = matching(facets.characters);
    const categoryIds = matching(facets.categories);
    if (characterIds.length) clauses.push(`character_id.in.(${characterIds.join(",")})`);
    if (categoryIds.length) clauses.push(`category_id.in.(${categoryIds.join(",")})`);
    query = query.or(clauses.join(","));
  }

  if (filters.sort === "newest") query = query.order("published_at", { ascending: false });
  else query = query.order("price", { ascending: filters.sort === "price-asc" });

  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("id").range(from, from + PAGE_SIZE - 1);
  // PGRST103: the page is past the last result, which is just an empty page.
  if (error) {
    if (error.code === "PGRST103") return { products: [], total: 0 };
    throw new Error(`Catalog search failed: ${error.message}`);
  }
  return { products: data.map(toCard), total: count ?? 0 };
}

export async function getProduct(slug: string): Promise<CatalogProductDetail | null> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return null;
  const { data } = await createPublicClient()
    .from("products")
    .select(COLUMNS)
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle()
    .throwOnError();
  return data ? toDetail(data) : null;
}

export async function getRelatedProducts(slug: string): Promise<CatalogProduct[]> {
  "use cache";
  cached();
  const product = await getProduct(slug);
  if (!product) return [];
  const { products } = await searchProducts({
    q: "",
    character: product.characterSlug ?? "",
    category: product.characterSlug ? "" : product.categorySlug,
    availability: "",
    sort: "newest",
    page: 1,
  });
  return products.filter((p) => p.id !== product.id).slice(0, 4);
}

export async function getAllProductSlugs(): Promise<{ slug: string; updated: string }[]> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return [];
  const { data } = await createPublicClient()
    .from("products")
    .select("slug, updated_at")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(1000)
    .throwOnError();
  return data.map((p) => ({ slug: p.slug, updated: p.updated_at }));
}

export type ContactSettings = { whatsappNumber: string | null; whatsappTemplate: string; instagram: string | null };
export async function getContact(): Promise<ContactSettings> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return { whatsappNumber: null, whatsappTemplate: "", instagram: null };
  const { data } = await createPublicClient()
    .from("business_settings")
    .select("whatsapp_number, whatsapp_template, instagram_handle")
    .single()
    .throwOnError();
  return {
    whatsappNumber: data.whatsapp_number,
    whatsappTemplate: data.whatsapp_template,
    instagram: data.instagram_handle,
  };
}

export type PublicEvent = {
  id: string;
  name: string;
  location: string;
  booth: string | null;
  starts_on: string;
  ends_on: string;
  status: string;
};
export async function getPublicEvents(): Promise<PublicEvent[]> {
  "use cache";
  cached();
  if (!isSupabaseConfigured) return [];
  const { data } = await createPublicClient()
    .from("events")
    .select("id, name, location, booth, starts_on, ends_on, status")
    .gte("ends_on", new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)) // Jakarta date
    .order("starts_on")
    .limit(4)
    .throwOnError();
  return data;
}
