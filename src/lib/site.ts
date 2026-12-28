/** Canonical origin, used for WhatsApp links, metadata and the sitemap. */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/$/, "");

/** Search engines are kept out until launch: set ALLOW_INDEXING=true and redeploy. */
export const allowIndexing = process.env.ALLOW_INDEXING === "true";

export function whatsappLink(number: string, message: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function productInquiry(template: string, product: { name: string; price: string; url: string }) {
  return template
    .replaceAll("{product}", product.name)
    .replaceAll("{price}", product.price)
    .replaceAll("{url}", product.url);
}
