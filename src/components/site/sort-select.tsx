"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function SortSelect({ value, options }: { value: string; options: { value: string; label: string; href: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Sort products"
      value={value}
      disabled={pending}
      onChange={(event) => {
        const option = options.find((o) => o.value === event.target.value);
        if (option) start(() => router.push(option.href, { scroll: false }));
      }}
      className="h-12 rounded-full border-2 border-line-strong bg-paper px-5 font-bold"
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
