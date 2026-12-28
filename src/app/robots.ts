import type { MetadataRoute } from "next";
import { allowIndexing, siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Crawlers must be able to fetch pages to see the noindex header set in next.config.ts.
  if (!allowIndexing) return { rules: { userAgent: "*", allow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/login"] }, sitemap: `${siteUrl}/sitemap.xml` };
}
