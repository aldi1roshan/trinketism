import type { MetadataRoute } from "next";
import { getAllProductSlugs, getFacets } from "@/lib/data/catalog";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, { characters }] = await Promise.all([getAllProductSlugs(), getFacets()]);
  return [
    { url: siteUrl },
    { url: `${siteUrl}/catalog` },
    { url: `${siteUrl}/characters` },
    ...characters.map((c) => ({ url: `${siteUrl}/characters/${c.slug}` })),
    ...products.map((p) => ({ url: `${siteUrl}/products/${p.slug}`, lastModified: p.updated })),
  ];
}
