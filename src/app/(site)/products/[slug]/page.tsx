import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InstagramIcon, WhatsAppIcon } from "@/components/site/icons";
import { AvailabilityBadge, ProductGrid } from "@/components/site/product-card";
import { ProductGallery } from "@/components/site/product-gallery";
import { buttonClass } from "@/components/ui/button";
import { getContact, getProduct, getRelatedProducts } from "@/lib/data/catalog";
import { formatRupiah } from "@/lib/format";
import { productInquiry, siteUrl, whatsappLink } from "@/lib/site";

type Props = PageProps<"/products/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found", robots: { index: false } };
  const description = product.description.slice(0, 160) || `${product.name}, ${formatRupiah(product.price)} at Trinketism.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title: product.name, description, images: product.image ? [product.image.url] : undefined },
  };
}

export default function ProductPage({ params }: Props) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <Link href="/catalog" className="inline-flex items-center gap-1 py-2 font-bold text-ink-soft hover:text-ink">
        <ChevronLeft className="size-5" /> All collectibles
      </Link>
      <Suspense fallback={<ProductSkeleton />}>
        <Product params={params} />
      </Suspense>
    </div>
  );
}

async function Product({ params }: { params: Props["params"] }) {
  const { slug } = await params;
  const [product, contact] = await Promise.all([getProduct(slug), getContact()]);
  if (!product) notFound();

  const price = formatRupiah(product.price);
  const url = `${siteUrl}/products/${product.slug}`;
  const cta = { ready: "Ask about this item", preorder: "Pre-order on WhatsApp", soldout: "Ask about a restock" }[product.availability];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    image: product.images.map((image) => image.url),
    category: product.category,
    offers: {
      "@type": "Offer",
      priceCurrency: "IDR",
      price: product.price,
      url,
      availability: { ready: "https://schema.org/InStock", preorder: "https://schema.org/PreOrder", soldout: "https://schema.org/OutOfStock" }[product.availability],
    },
  };

  return (
    <>
      {!product.isDemo && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <article className="mt-4 grid gap-8 md:grid-cols-2 lg:gap-14">
        <ProductGallery id={product.id} images={product.images} />
        <div className="md:py-4">
          <AvailabilityBadge value={product.availability} isDemo={product.isDemo} className="inline-block text-sm" />
          <h1 className="mt-4 text-3xl leading-tight sm:text-4xl">{product.name}</h1>
          <p className="mt-3 text-3xl font-extrabold tabular-nums">{price}</p>
          {product.availability === "preorder" && !product.isDemo && (
            <p className="mt-4 rounded-lg bg-warn-soft px-4 py-3">
              {product.preorderNote ?? "This item is on pre-order. Ask us for the estimated arrival."}
            </p>
          )}
          <div className="mt-7">
            {product.isDemo ? (
              <p className="rounded-lg bg-warn-soft px-4 py-3">This is a demo item for previewing the website. The name, price and stock aren&apos;t real, and it isn&apos;t for sale.</p>
            ) : contact.whatsappNumber ? (
              <a
                href={whatsappLink(contact.whatsappNumber, productInquiry(contact.whatsappTemplate, { name: product.name, price, url }))}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass({ size: "lg" }, "w-full sm:w-auto")}
              >
                <WhatsAppIcon className="size-6" /> {cta}
              </a>
            ) : contact.instagram ? (
              <a href={`https://www.instagram.com/${contact.instagram}`} target="_blank" rel="noopener noreferrer" className={buttonClass({ size: "lg" }, "w-full sm:w-auto")}>
                <InstagramIcon className="size-6" /> Ask on Instagram
              </a>
            ) : (
              <p className="rounded-lg bg-butter px-4 py-3">Online inquiries open soon. You can find us at our next booth.</p>
            )}
            {!product.isDemo && <p className="mt-3 text-sm text-ink-soft">Orders are arranged in chat. There is no online checkout.</p>}
          </div>
          {product.description && <p className="mt-8 max-w-prose leading-relaxed whitespace-pre-line">{product.description}</p>}
          <dl className="mt-8 grid max-w-sm grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t-2 border-line pt-5">
            {product.character && (
              <>
                <dt className="text-ink-soft">Character</dt>
                <dd><Link href={`/characters/${product.characterSlug}`} className="font-bold text-orange-ink underline underline-offset-4">{product.character}</Link></dd>
              </>
            )}
            <dt className="text-ink-soft">Type</dt>
            <dd><Link href={`/catalog?category=${product.categorySlug}`} className="font-bold text-orange-ink underline underline-offset-4">{product.category}</Link></dd>
          </dl>
        </div>
      </article>
      <Related slug={product.slug} />
    </>
  );
}

async function Related({ slug }: { slug: string }) {
  const products = await getRelatedProducts(slug);
  if (products.length === 0) return null;
  return (
    <section className="mt-24">
      <h2 className="mb-8 text-3xl">They&apos;d look good together</h2>
      <ProductGrid products={products} />
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div role="status" aria-label="Loading product" className="mt-4 grid gap-8 md:grid-cols-2 lg:gap-14">
      <div className="skeleton aspect-square rounded-2xl" />
      <div className="space-y-4 md:py-4">
        <div className="skeleton h-7 w-28" />
        <div className="skeleton h-10 w-4/5" />
        <div className="skeleton h-9 w-2/5" />
        <div className="skeleton h-13 w-56 rounded-full" />
      </div>
    </div>
  );
}
