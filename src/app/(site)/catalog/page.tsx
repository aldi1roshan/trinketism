import { Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { SortSelect } from "@/components/site/sort-select";
import { EmptyShelf } from "@/components/site/empty-shelf";
import { ProductGrid, ProductGridSkeleton } from "@/components/site/product-card";
import { buttonClass } from "@/components/ui/button";
import { type CatalogFilters, getFacets, PAGE_SIZE, parseCatalogFilters, searchProducts, SORTS } from "@/lib/data/catalog";
import { cx, formatNumber } from "@/lib/format";

export const metadata: Metadata = {
  title: "Shop all collectibles",
  description: "Browse plushies, keychains, gachapon, figures, stationery and bags. Filter by character, category and availability.",
};

function hrefWith(filters: CatalogFilters, change: Partial<CatalogFilters>) {
  const next = { ...filters, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.character) params.set("character", next.character);
  if (next.category) params.set("category", next.category);
  if (next.availability) params.set("availability", next.availability);
  if (next.sort !== "newest") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const query = params.toString();
  return query ? `/catalog?${query}` : "/catalog";
}

export default function CatalogPage({ searchParams }: PageProps<"/catalog">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="enter text-4xl sm:text-5xl">The collection</h1>
      <Suspense fallback={<div className="mt-8"><div className="skeleton mb-8 h-40" /><ProductGridSkeleton /></div>}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Catalog({ searchParams }: { searchParams: PageProps<"/catalog">["searchParams"] }) {
  const filters = parseCatalogFilters(await searchParams);
  const { characters, categories } = await getFacets();
  const hasFilters = Boolean(filters.q || filters.character || filters.category || filters.availability);

  return (
    <>
      <div id="search" className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Form action="/catalog" scroll={false} role="search" className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input
            key={filters.q}
            type="search"
            name="q"
            defaultValue={filters.q}
            aria-label="Search products"
            placeholder="Try “plush” or “keychain”"
            maxLength={80}
            enterKeyHint="search"
            className="h-12 w-full rounded-full border-2 border-line-strong bg-paper pr-5 pl-12 placeholder:text-ink-soft"
          />
          {(["character", "category", "availability"] as const).map((name) => filters[name] && <input key={name} type="hidden" name={name} value={filters[name]} />)}
          {filters.sort !== "newest" && <input type="hidden" name="sort" value={filters.sort} />}
        </Form>
        <SortSelect
          value={filters.sort}
          options={Object.entries(SORTS).map(([value, label]) => ({ value, label, href: hrefWith(filters, { sort: value as CatalogFilters["sort"] }) }))}
        />
      </div>

      <div className="mt-5 space-y-3">
        <ChipRow label="Availability">
          {([["", "Everything"], ["ready", "Ready Stock"], ["preorder", "Pre-order"]] as const).map(([value, label]) => (
            <Chip key={value} href={hrefWith(filters, { availability: value })} active={filters.availability === value}>{label}</Chip>
          ))}
        </ChipRow>
        <ChipRow label="Character">
          {characters.map((c) => {
            const active = filters.character === c.slug;
            return <Chip key={c.id} href={hrefWith(filters, { character: active ? "" : c.slug })} active={active}>{c.name}</Chip>;
          })}
        </ChipRow>
        <ChipRow label="Type">
          {categories.map((c) => {
            const active = filters.category === c.slug;
            return <Chip key={c.id} href={hrefWith(filters, { category: active ? "" : c.slug })} active={active}>{c.name}</Chip>;
          })}
        </ChipRow>
      </div>

      <Suspense key={JSON.stringify(filters)} fallback={<div className="mt-10"><div className="skeleton mb-6 h-5 w-32" /><ProductGridSkeleton /></div>}>
        <Results filters={filters} hasFilters={hasFilters} />
      </Suspense>
    </>
  );
}

async function Results({ filters, hasFilters }: { filters: CatalogFilters; hasFilters: boolean }) {
  const { products, total } = await searchProducts(filters);
  const pages = Math.ceil(total / PAGE_SIZE);
  if (products.length === 0) {
    return (
      <div className="mt-10">
        <EmptyShelf title={hasFilters || filters.page > 1 ? "Nothing on this shelf" : "We're stocking the shelves"}>
          {hasFilters || filters.page > 1 ? (
            <>
              <p>No products match those filters. Try removing one or searching for something broader.</p>
              <Link href="/catalog" className={buttonClass({}, "mt-5")}>Clear all filters</Link>
            </>
          ) : (
            <p>The first items are on their way. Check back soon.</p>
          )}
        </EmptyShelf>
      </div>
    );
  }
  return (
    <div className="mt-10">
      <div className="mb-6 flex items-center gap-4" role="status">
        <p className="font-bold">{formatNumber(total)} {total === 1 ? "item" : "items"}</p>
        {hasFilters && <Link href="/catalog" className="py-1 font-bold text-orange-ink underline underline-offset-4">Clear filters</Link>}
      </div>
      <ProductGrid products={products} priorityCount={8} />
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-14 flex items-center justify-center gap-4">
          {filters.page > 1 && <Link href={hrefWith(filters, { page: filters.page - 1 })} className={buttonClass({ variant: "secondary" })}>Previous</Link>}
          <span className="tabular-nums">Page {filters.page} of {pages}</span>
          {filters.page < pages && <Link href={hrefWith(filters, { page: filters.page + 1 })} className={buttonClass({ variant: "secondary" })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {children}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cx(
        "inline-flex min-h-10 shrink-0 items-center rounded-full border-2 px-4 text-sm font-bold transition duration-200 active:scale-95",
        active ? "border-ink bg-ink text-cream" : "border-line bg-paper hover:border-orange",
      )}
    >
      {children}
    </Link>
  );
}
