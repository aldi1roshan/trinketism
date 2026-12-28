"use client";

import { Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/brand/logo";

const links = [
  { href: "/catalog", label: "Shop" },
  { href: "/characters", label: "Characters" },
  { href: "/#booth", label: "Find our booth" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="sticky top-0 z-40" style={{ viewTransitionName: "site-header" }}>
      <div className="relative z-10 bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" onClick={close} aria-label="Trinketism home" className="mt-1 mr-auto self-start rounded-full">
            {/* Hangs over the awning like a shop sign, which keeps the lettering readable. */}
            <Logo size={88} eager />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="rounded-full px-4 py-2.5 font-bold transition-colors hover:bg-butter">
                {link.label}
              </Link>
            ))}
          </nav>
          <Link href="/catalog#search" onClick={close} aria-label="Search products" className="grid size-11 place-items-center rounded-full transition-colors hover:bg-butter">
            <Search className="size-5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-11 place-items-center rounded-full hover:bg-butter md:hidden"
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
        <nav id="mobile-menu" aria-label="Mobile" hidden={!open} className="px-4 pt-7 pb-3 md:hidden">
          {links.map((link, i) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={close}
              style={{ "--i": i } as React.CSSProperties}
              className="enter block rounded-lg px-3 py-3 font-display text-xl"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="awning" aria-hidden />
    </header>
  );
}
