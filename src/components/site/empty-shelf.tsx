import type { ReactNode } from "react";
import { CategoryArt } from "@/components/brand/category-art";

export function EmptyShelf({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-butter px-6 py-14 text-center">
      <div className="mx-auto mb-5 flex max-w-60 items-end justify-center gap-2 border-b-4 border-ink" aria-hidden>
        <CategoryArt slug="gachapon" className="size-14" />
        <CategoryArt slug="plushies" className="size-20" />
        <CategoryArt slug="charms" className="size-14" />
      </div>
      <h2 className="text-2xl">{title}</h2>
      <div className="mx-auto mt-2 max-w-md text-ink-soft">{children}</div>
    </div>
  );
}
