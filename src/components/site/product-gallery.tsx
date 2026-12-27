"use client";

import Image from "next/image";
import { useState, ViewTransition } from "react";
import { CategoryArt } from "@/components/brand/category-art";
import type { CatalogImage } from "@/lib/data/catalog";
import { cx } from "@/lib/format";

export function ProductGallery({ id, images, categorySlug }: { id: string; images: CatalogImage[]; categorySlug: string }) {
  const [current, setCurrent] = useState(0);
  return (
    <div>
      <ViewTransition name={`product-${id}`} share="product-photo" default="none">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-butter">
          {images.length === 0 ? (
            <div className="grid size-full place-items-center">
              <CategoryArt slug={categorySlug} className="w-3/5 animate-float" />
              <p className="absolute bottom-5 text-sm text-ink-soft">Photo coming soon</p>
            </div>
          ) : (
            // Only the first and visited photos mount, then crossfade in place.
            images.map((image, i) =>
              i === current || i === 0 ? (
                <Image
                  key={image.url}
                  src={image.url}
                  alt={image.alt}
                  aria-hidden={i !== current}
                  fill
                  preload={i === 0}
                  sizes="(min-width: 1024px) 540px, (min-width: 768px) 50vw, 100vw"
                  className={cx("object-cover", i === current ? "z-1 animate-[fade-in_0.35s_ease-out]" : "")}
                />
              ) : null,
            )
          )}
        </div>
      </ViewTransition>
      {images.length > 1 && (
        <ul className="mt-4 flex gap-3 overflow-x-auto p-1">
          {images.map((image, i) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                aria-pressed={i === current}
                className={cx("relative block size-18 overflow-hidden rounded-lg border-3 transition active:scale-95", i === current ? "border-orange" : "border-transparent opacity-75 hover:opacity-100")}
              >
                <Image src={image.url} alt="" fill sizes="72px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
