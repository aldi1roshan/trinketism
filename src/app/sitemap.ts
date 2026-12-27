import type { MetadataRoute } from "next";
import { getAllProductSlugs } from "@/lib/data/catalog";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getAllProductSlugs();
  return [
    { url: siteUrl },
    { url: `${siteUrl}/catalog` },
    { url: `${siteUrl}/characters` },
    ...products.map((p) => ({ url: `${siteUrl}/products/${p.slug}`, lastModified: p.updated })),
  ];
}
