import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EmptyShelf } from "@/components/site/empty-shelf";
import { CreditLine } from "@/components/site/photo-credit";
import { ProductGrid, ProductGridSkeleton } from "@/components/site/product-card";
import { buttonClass } from "@/components/ui/button";
import { getFacets, parseCatalogFilters, searchProducts } from "@/lib/data/catalog";
import { formatNumber } from "@/lib/format";

type Props = PageProps<"/characters/[slug]">;

async function findCharacter(params: Props["params"]) {
  const { slug } = await params;
  return (await getFacets()).characters.find((c) => c.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const character = await findCharacter(params);
  if (!character) return { title: "Character not found", robots: { index: false } };
  return {
    title: `${character.name} collection`,
    description: `Browse ${character.name} merchandise at Trinketism.`,
    alternates: { canonical: `/characters/${character.slug}` },
    openGraph: { images: character.photos[0] ? [character.photos[0].url] : undefined },
  };
}

export default function CharacterPage({ params }: Props) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <Link href="/characters" className="inline-flex items-center gap-1 py-2 font-bold text-ink-soft hover:text-ink">
        <ChevronLeft className="size-5" /> All characters
      </Link>
      <Suspense fallback={<div className="mt-4"><div className="skeleton mb-10 h-48 rounded-2xl" /><ProductGridSkeleton /></div>}>
        <Collection params={params} />
      </Suspense>
    </div>
  );
}

async function Collection({ params }: { params: Props["params"] }) {
  const character = await findCharacter(params);
  if (!character) notFound();
  const [photo, ...more] = character.photos;
  const { products, total } = await searchProducts(parseCatalogFilters({ character: character.slug }));
  return (
    <>
      <header className="confetti mt-4 mb-10 flex items-center gap-5 overflow-hidden rounded-2xl bg-peach p-5 sm:gap-8 sm:p-8">
        {photo && (
          <span className="enter-pop relative aspect-square w-28 shrink-0 overflow-hidden rounded-xl sm:w-44">
            <Image src={photo.url} alt={photo.alt} fill preload sizes="(min-width: 640px) 176px, 112px" className="object-cover" />
          </span>
        )}
        <div className="min-w-0 py-4">
          <h1 className="enter text-3xl sm:text-5xl">{character.name}</h1>
          <p className="mt-2">{total === 0 ? "Nothing on this shelf yet" : `${formatNumber(total)} ${total === 1 ? "item" : "items"} on this shelf`}</p>
          {photo?.credit && <p className="mt-3 text-sm text-ink-soft">Example photo, not our stock. <CreditLine credit={photo.credit} /></p>}
        </div>
      </header>
      {more.length > 0 && (
        <ul aria-label={`More ${character.name} photos`} className="-mt-4 mb-10 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
          {more.map((extra) => (
            <li key={extra.url} className="reveal">
              <span className="relative block aspect-square overflow-hidden rounded-xl">
                <Image src={extra.url} alt={extra.alt} fill sizes="(min-width: 640px) 260px, 50vw" className="object-cover" />
              </span>
              {extra.credit && <p className="mt-2 text-sm text-ink-soft">Example photo. <CreditLine credit={extra.credit} /></p>}
            </li>
          ))}
        </ul>
      )}
      {products.length === 0 ? (
        <EmptyShelf title="New friends are on the way">
          <p>There are no {character.name} items listed right now.</p>
          <Link href="/catalog" className={buttonClass({}, "mt-5")}>See everything</Link>
        </EmptyShelf>
      ) : (
        <ProductGrid products={products} priorityCount={4} />
      )}
      {total > products.length && (
        <p className="mt-12 text-center">
          <Link href={`/catalog?character=${character.slug}`} className={buttonClass({ variant: "secondary" })}>See all {formatNumber(total)} items</Link>
        </p>
      )}
    </>
  );
}
