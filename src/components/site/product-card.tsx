import { ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { CategoryArt } from "@/components/brand/category-art";
import { cx, formatRupiah } from "@/lib/format";
import type { Availability, CatalogProduct } from "@/lib/data/catalog";

const availability = {
  ready: { label: "Ready Stock", className: "bg-good-soft text-good" },
  preorder: { label: "Pre-order", className: "bg-warn-soft text-warn" },
  soldout: { label: "Sold out", className: "bg-line text-ink" },
} as const;

export function AvailabilityBadge({ value, className }: { value: Availability; className?: string }) {
  const { label, className: tone } = availability[value];
  return <span className={cx("rounded-full px-3 py-1 text-xs font-extrabold", tone, className)}>{label}</span>;
}

export function ProductCard({ product, priority = false }: { product: CatalogProduct; priority?: boolean }) {
  return (
    <Link href={`/products/${product.slug}`} prefetch className="group block rounded-xl outline-offset-4">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-butter transition duration-300 ease-out group-hover:-translate-y-1.5 group-hover:shadow-lift">
        <ViewTransition name={`product-${product.id}`} share="product-photo" default="none">
          {product.image ? (
            <Image
              src={product.image.url}
              alt={product.image.alt}
              fill
              preload={priority}
              sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
              className="object-cover transition duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="grid size-full place-items-center">
              <CategoryArt slug={product.categorySlug} className="w-3/5 transition duration-500 ease-spring group-hover:-rotate-6 group-hover:scale-110" />
            </div>
          )}
        </ViewTransition>
        <AvailabilityBadge value={product.availability} className="absolute top-3 left-3" />
      </div>
      <div className="px-1 pt-3">
        <p className="text-sm text-ink-soft">{product.character ?? product.category}</p>
        <h3 className="line-clamp-2 font-sans text-base leading-snug font-bold tracking-normal decoration-orange decoration-2 underline-offset-4 group-hover:underline">
          {product.name}
        </h3>
        <p className="mt-1 font-extrabold tabular-nums">{formatRupiah(product.price)}</p>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: CatalogProduct[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
      {products.map((product, i) => (
        <li key={product.id} className={i < priorityCount ? "enter" : "reveal"} style={{ "--i": i } as React.CSSProperties}>
          <ProductCard product={product} priority={i < Math.min(priorityCount, 2)} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading products" className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="skeleton aspect-square rounded-xl" />
          <div className="skeleton mt-4 h-4 w-3/4" />
          <div className="skeleton mt-2 h-4 w-2/5" />
        </div>
      ))}
    </div>
  );
}
