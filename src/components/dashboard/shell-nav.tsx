"use client";

import { BarChart3, Bell, Boxes, CalendarDays, LayoutDashboard, Menu, Package, Receipt, Settings, ShoppingBasket, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef } from "react";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import { Logo } from "@/components/brand/logo";
import { cx } from "@/lib/format";

const items = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/pos", label: "Point of sale", icon: ShoppingBasket },
  { href: "/dashboard/transactions", label: "Transactions", icon: Receipt },
  { href: "/dashboard/products", label: "Products", icon: Package },
  { href: "/dashboard/inventory", label: "Inventory", icon: Boxes },
  { href: "/dashboard/events", label: "Events", icon: CalendarDays },
  { href: "/dashboard/reports", label: "Reports", icon: BarChart3, owner: true },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/users", label: "Users", icon: Users, owner: true },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, owner: true },
  { href: "/dashboard/account", label: "My account", icon: UserRound },
];

function NavLinks({ isOwner, unread, onNavigate }: { isOwner: boolean; unread: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {items.filter((item) => isOwner || !item.owner).map(({ href, label, icon: Icon }) => {
        const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx("flex min-h-11 items-center gap-3 rounded-md px-3 font-bold", active ? "bg-peach" : "text-ink-soft hover:bg-butter hover:text-ink")}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              {label}
              {label === "Notifications" && unread > 0 && (
                <span className="ml-auto rounded-full bg-orange px-2 py-0.5 text-xs font-extrabold text-ink">{unread > 99 ? "99+" : unread}<span className="sr-only"> unread</span></span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ShellNav({ isOwner, unread, account }: { isOwner: boolean; unread: number; account: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  useCloseOnHide(drawer);
  const close = () => drawer.current?.close();
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-paper lg:flex print:hidden">
        <Link href="/dashboard" aria-label="Dashboard home" className="m-5 mb-4 w-fit rounded-md"><Logo compact className="h-9" /></Link>
        <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3"><NavLinks {...{ isOwner, unread }} /></nav>
        <div className="border-t border-line p-4">{account}</div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-line bg-paper px-2 lg:hidden print:hidden">
        <button type="button" onClick={() => drawer.current?.showModal()} aria-label="Open menu" className="grid size-11 place-items-center rounded-full"><Menu className="size-6" /></button>
        <Link href="/dashboard" aria-label="Dashboard home" className="mr-auto rounded-md"><Logo compact className="h-7" /></Link>
        <Link href="/dashboard/notifications" aria-label={`Notifications, ${unread} unread`} className="relative grid size-11 place-items-center rounded-full">
          <Bell className="size-5" />
          {unread > 0 && <span className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-paper bg-orange-strong" />}
        </Link>
        <Link href="/dashboard/pos" className="rounded-full bg-orange px-4 py-2 font-bold">Sell</Link>
      </header>
      <dialog ref={drawer} aria-label="Menu" onClick={(e) => e.target === e.currentTarget && close()} className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-paper p-0 backdrop:bg-ink/50">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between p-4"><Logo compact className="h-9" /><button type="button" onClick={close} aria-label="Close menu" className="grid size-11 place-items-center rounded-full"><X /></button></div>
          <nav aria-label="Dashboard menu" className="flex-1 overflow-y-auto px-3"><NavLinks {...{ isOwner, unread }} onNavigate={close} /></nav>
          <div className="border-t border-line p-4">{account}</div>
        </div>
      </dialog>
    </>
  );
}
