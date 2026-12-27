import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import Link from "next/link";
import { CategoryArt } from "@/components/brand/category-art";
import { CharacterTile } from "@/components/site/character-tile";
import { EmptyShelf } from "@/components/site/empty-shelf";
import { GachaMachine, type GachaPrize } from "@/components/site/gacha-machine";
import { InstagramIcon } from "@/components/site/icons";
import { ProductGrid } from "@/components/site/product-card";
import { buttonClass } from "@/components/ui/button";
import { getContact, getFacets, getHomeProducts, getPublicEvents } from "@/lib/data/catalog";
import { formatDateRange, formatRupiah } from "@/lib/format";

const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

export default async function HomePage() {
  const [products, facets, events, contact] = await Promise.all([
    getHomeProducts(),
    getFacets(),
    getPublicEvents(),
    getContact(),
  ]);

  const prizes: GachaPrize[] = products.length
    ? products.map((p) => ({ name: p.name, href: `/products/${p.slug}`, note: `You got… ${formatRupiah(p.price)}` }))
    : facets.categories.length
      ? facets.categories.map((c) => ({ name: c.name, href: `/catalog?category=${c.slug}`, note: "Today's lucky shelf" }))
      : [{ name: "The whole collection", href: "/catalog", note: "You got…" }];

  return (
    <>
      <section className="relative -mt-7 bg-peach/60 pt-7">
        <CategoryArt slug="charms" className="absolute top-14 left-[42%] hidden w-14 animate-float opacity-80 lg:block" />
        <CategoryArt slug="accessories" className="absolute bottom-16 left-[46%] hidden w-14 animate-float opacity-80 [animation-delay:-2s] lg:block" />
        <CategoryArt slug="gachapon" className="absolute top-20 right-[3%] hidden w-12 animate-float opacity-80 [animation-delay:-4s] lg:block" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-14 sm:px-6 md:grid-cols-[1.15fr_1fr] md:pt-16 lg:pb-20">
          <div>
            <h1 className="enter text-[clamp(2.6rem,8vw,4.75rem)] leading-[1.02]">
              Small friends looking for a good shelf
            </h1>
            <p className="enter mt-5 max-w-lg text-lg text-ink-soft" style={i(1)}>
              Plushies, keychains, gachapon and everyday Japanese goods from the characters you grew up with, and the ones you just met.
            </p>
            <div className="enter mt-8 flex flex-wrap gap-3" style={i(2)}>
              <Link href="/catalog" className={buttonClass({ size: "lg" }, "group")}>
                Browse the collection
                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="#booth" className={buttonClass({ variant: "secondary", size: "lg" })}>Find our booth</Link>
            </div>
          </div>
          <div className="enter-pop" style={i(3)}>
            <GachaMachine prizes={prizes} />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-24 px-4 pt-20 sm:px-6">
        {facets.characters.length > 0 && (
          <section aria-labelledby="characters-title">
            <h2 id="characters-title" className="text-3xl sm:text-4xl">Who are you looking for?</h2>
            <ul className="mt-8 grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-5 lg:grid-cols-9">
              {facets.characters.slice(0, 9).map((character, n) => (
                <li key={character.id} className="reveal">
                  <CharacterTile character={character} index={n} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="new-title">
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 id="new-title" className="text-3xl sm:text-4xl">Fresh on the shelf</h2>
            {products.length > 0 && (
              <Link href="/catalog" className="shrink-0 py-2 font-bold text-orange-ink underline-offset-4 hover:underline">See everything</Link>
            )}
          </div>
          {products.length > 0 ? (
            <ProductGrid products={products} />
          ) : (
            <EmptyShelf title="We're stocking the shelves">
              <p>The first items are on their way. Check back soon{contact.instagram ? ` or follow @${contact.instagram} for the drop` : ""}.</p>
            </EmptyShelf>
          )}
        </section>

        <section aria-label="Ready Stock and Pre-order" className="grid gap-5 md:grid-cols-2">
          <AvailabilityPanel
            href="/catalog?availability=ready" art="plushies" title="Ready Stock" tone="bg-good-soft"
            text="Already with us. Ask on WhatsApp and we'll arrange it, or pick it up at our next booth."
          />
          <AvailabilityPanel
            href="/catalog?availability=preorder" art="bags" title="Pre-order" tone="bg-warn-soft"
            text="Still on its way to us. Reserve early; the product page shows any arrival details."
          />
        </section>

        {facets.categories.length > 0 && (
          <section aria-labelledby="categories-title">
            <h2 id="categories-title" className="text-3xl sm:text-4xl">Pick a shelf</h2>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {facets.categories.map((category) => (
                <li key={category.id} className="reveal">
                  <Link href={`/catalog?category=${category.slug}`} className="group flex h-full items-center gap-3 rounded-xl border-2 border-line bg-paper p-3 font-bold transition-colors hover:border-orange sm:flex-col sm:py-6 sm:text-center">
                    <CategoryArt slug={category.slug} className="w-14 shrink-0 transition duration-500 ease-spring group-hover:-rotate-8 group-hover:scale-110 sm:w-20" />
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="booth" aria-labelledby="booth-title" className="reveal overflow-hidden rounded-2xl bg-butter">
          <div className="awning h-7!" aria-hidden />
          <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 id="booth-title" className="text-3xl sm:text-4xl">Come squish things in person</h2>
              <p className="mt-3 max-w-sm text-ink-soft">We set up at bazaars and collector events. Pay with cash or QRIS at the booth.</p>
            </div>
            {events.length > 0 ? (
              <ul className="space-y-3">
                {events.map((event) => (
                  <li key={event.id} className="rounded-lg bg-paper p-5">
                    <h3 className="font-sans text-lg tracking-normal">
                      {event.name}
                      {event.status === "active" && <span className="ml-2 rounded-full bg-good-soft px-2.5 py-1 align-middle text-xs font-extrabold text-good">Open now</span>}
                    </h3>
                    <p className="mt-2 flex items-center gap-2 text-ink-soft"><CalendarDays className="size-4 shrink-0" />{formatDateRange(event.starts_on, event.ends_on)}</p>
                    <p className="mt-1 flex items-center gap-2 text-ink-soft"><MapPin className="size-4 shrink-0" />{event.location}{event.booth && `, booth ${event.booth}`}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="self-center rounded-lg bg-paper p-6">
                <p className="font-bold">No booth dates announced yet.</p>
                {contact.instagram ? (
                  <a href={`https://www.instagram.com/${contact.instagram}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 font-bold text-orange-ink underline underline-offset-4">
                    <InstagramIcon /> Follow @{contact.instagram} for the next one
                  </a>
                ) : (
                  <p className="mt-1 text-ink-soft">The next event will show up here.</p>
                )}
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="how-title">
          <h2 id="how-title" className="text-3xl sm:text-4xl">How to bring one home</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              ["Find your trinket", "Browse by character or shelf, and check whether it's Ready Stock or Pre-order."],
              ["Ask us on WhatsApp", "The button on each product opens a chat with the item already filled in."],
              ["We sort out the rest", "We confirm availability, payment and delivery with you in the chat."],
            ].map(([title, text], n) => (
              <li key={title} className="reveal flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-orange font-display text-lg" aria-hidden>{n + 1}</span>
                <div>
                  <h3 className="font-sans text-lg tracking-normal">{title}</h3>
                  <p className="mt-1 text-ink-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}

function AvailabilityPanel(props: { href: string; art: string; title: string; text: string; tone: string }) {
  return (
    <Link href={props.href} className={`reveal group flex items-center gap-5 rounded-2xl p-6 sm:p-8 ${props.tone}`}>
      <CategoryArt slug={props.art} className="w-24 shrink-0 transition duration-500 ease-spring group-hover:-translate-y-2 group-hover:rotate-3 sm:w-32" />
      <span>
        <span className="font-display text-2xl">{props.title}</span>
        <span className="mt-1 block">{props.text}</span>
      </span>
    </Link>
  );
}
