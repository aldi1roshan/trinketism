import type { Metadata } from "next";
import Link from "next/link";
import { CategoryArt } from "@/components/brand/category-art";
import { CharacterTile } from "@/components/site/character-tile";
import { EmptyShelf } from "@/components/site/empty-shelf";
import { getFacets } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Characters and categories",
  description: "Browse Trinketism by character or by type of collectible.",
};

export default async function CharactersPage() {
  const { characters, categories } = await getFacets();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="enter text-4xl sm:text-5xl">Characters</h1>
      {characters.length === 0 ? (
        <div className="mt-8"><EmptyShelf title="No characters here yet" /></div>
      ) : (
        <ul className="mt-8 grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-5 lg:grid-cols-6">
          {characters.map((character, i) => (
            <li key={character.id} className="enter-pop" style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
              <CharacterTile character={character} index={i} />
            </li>
          ))}
        </ul>
      )}
      {categories.length > 0 && (
        <>
          <h2 className="mt-20 text-3xl">Or by type</h2>
          <ul className="mt-6 flex flex-wrap gap-3">
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/catalog?category=${category.slug}`} className="flex items-center gap-2 rounded-full border-2 border-line bg-paper py-1.5 pr-5 pl-2 font-bold transition-colors hover:border-orange">
                  <CategoryArt slug={category.slug} className="size-10" />
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
