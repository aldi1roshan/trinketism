import type { Metadata } from "next";
import Image from "next/image";
import { CreditLine } from "@/components/site/photo-credit";
import { getFacets } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Photo credits",
  description: "Photographers and licenses behind the example photos on this website.",
  alternates: { canonical: "/credits" },
};

export default async function CreditsPage() {
  const { characters } = await getFacets();
  const photos = characters.flatMap((c) => c.photos.flatMap((p) => (p.credit ? [{ ...p, credit: p.credit, character: c.name }] : [])));
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <h1 className="enter text-4xl">Photo credits</h1>
      {photos.length === 0 ? (
        <p className="mt-4">No licensed photos are in use right now.</p>
      ) : (
        <>
          <p className="mt-4">
            These example photos show the kind of merchandise each character has. They aren&apos;t photos of our stock. We use them under the licenses below, cropped and resized; our crops of BY-SA photos are shared under the same license.
            Characters belong to their respective owners, who aren&apos;t affiliated with this shop.
          </p>
          <ul className="mt-8 space-y-4">
            {photos.map((photo) => (
              <li key={photo.url} className="flex items-center gap-4">
                <Image src={photo.url} alt="" width={96} height={120} className="h-20 w-16 shrink-0 rounded-md object-cover" />
                <div className="min-w-0">
                  <p className="font-bold">{photo.character}: {photo.alt}</p>
                  <p className="text-sm break-words text-ink-soft"><CreditLine credit={photo.credit} /></p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
