import Image from "next/image";
import Link from "next/link";
import type { CharacterFacet } from "@/lib/data/catalog";
import { cx } from "@/lib/format";

const tones = ["bg-orange", "bg-butter", "bg-peach"];

/** A character's shelf. Shows a real merchandise photo, or just the name until there is one. */
export function CharacterCard({ character, index }: { character: CharacterFacet; index: number }) {
  const photo = character.photos[0];
  return (
    <Link
      href={`/characters/${character.slug}`}
      className={cx(
        "group relative block aspect-4/5 overflow-hidden rounded-xl outline-offset-4 transition duration-400 ease-spring hover:-translate-y-1.5 hover:-rotate-1 hover:shadow-lift active:scale-[0.97]",
        tones[index % tones.length],
      )}
    >
      {photo ? (
        <>
          <Image
            src={photo.url}
            alt={photo.alt}
            fill
            sizes="(min-width: 1024px) 210px, 33vw"
            className="object-cover transition duration-500 ease-out group-hover:scale-105"
          />
          <span className="absolute inset-x-1.5 bottom-1.5 rounded-lg bg-paper px-1.5 py-1.5 text-center text-xs leading-tight font-extrabold sm:inset-x-3 sm:bottom-3 sm:px-3 sm:py-2 sm:text-base">
            {character.name}
          </span>
        </>
      ) : (
        <span className="confetti flex size-full flex-col items-center justify-center gap-2 p-2 text-center">
          <span className="font-display text-[clamp(0.95rem,4vw,1.6rem)] leading-tight transition duration-400 ease-spring group-hover:scale-105">{character.name}</span>
          <span className="text-xs sm:text-sm">Photo coming soon</span>
        </span>
      )}
    </Link>
  );
}

/** Wraps to centred rows, so any number of characters looks intentional. */
export function CharacterGrid({ characters, itemClass }: { characters: CharacterFacet[]; itemClass: string }) {
  return (
    <ul className="mt-8 flex flex-wrap justify-center gap-2.5 sm:gap-4 lg:gap-5">
      {characters.map((character, i) => (
        <li key={character.id} className={cx("w-[calc((100%-1.25rem)/3)] sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-5rem)/5)]", itemClass)} style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
          <CharacterCard character={character} index={i} />
        </li>
      ))}
    </ul>
  );
}

/** Each character's further photos, linking to its collection. Shows up once there are enough to fill a row. */
export function PhotoWall({ characters }: { characters: CharacterFacet[] }) {
  const rounds = Math.max(0, ...characters.map((c) => c.photos.length));
  const photos = Array.from({ length: rounds }, (_, n) => characters.flatMap((c) => (n > 0 && c.photos[n] ? [{ character: c, photo: c.photos[n] }] : []))).flat().slice(0, 8);
  const shown = photos.slice(0, photos.length - (photos.length % 4));
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="wall-title">
      <h2 id="wall-title" className="text-3xl sm:text-4xl">Peek inside the collections</h2>
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {shown.map(({ character, photo }) => (
          <li key={photo.url} className="reveal">
            <Link href={`/characters/${character.slug}`} className="group relative block aspect-square overflow-hidden rounded-xl bg-butter outline-offset-4 transition duration-400 ease-spring hover:-translate-y-1.5 hover:shadow-lift active:scale-[0.97]">
              <Image src={photo.url} alt={photo.alt} fill sizes="(min-width: 1024px) 260px, 50vw" className="object-cover transition duration-500 ease-out group-hover:scale-105" />
              <span className="absolute bottom-2 left-2 rounded-full bg-paper px-3 py-1 text-sm font-extrabold sm:bottom-3 sm:left-3">{character.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
