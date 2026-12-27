import Image from "next/image";
import Link from "next/link";
import type { Facet } from "@/lib/data/catalog";

const tones = ["bg-orange", "bg-butter", "bg-peach"];

export function CharacterTile({ character, index }: { character: Facet; index: number }) {
  return (
    <Link href={`/catalog?character=${character.slug}`} className="group flex flex-col items-center gap-2.5 rounded-xl text-center text-sm leading-tight font-bold">
      <span
        className={`relative grid aspect-square w-full max-w-28 place-items-center overflow-hidden rounded-full border-3 border-ink font-display text-3xl transition duration-400 ease-spring group-hover:-translate-y-1.5 group-hover:-rotate-6 ${tones[index % 3]}`}
        aria-hidden
      >
        {character.image ? (
          <Image src={character.image} alt="" fill sizes="112px" className="object-cover" />
        ) : (
          character.name.slice(0, 1)
        )}
      </span>
      {character.name}
    </Link>
  );
}
