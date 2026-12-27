import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { ShellNav } from "@/components/dashboard/shell-nav";
import { PageSkeleton } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Trinketism dashboard" }, robots: { index: false } };

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<div className="p-6 lg:pl-66"><PageSkeleton /></div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { data: unread } = await (await createClient()).rpc("count_unread_notifications");
  return (
    <div className="lg:flex">
      <ShellNav
        isOwner={user.isOwner}
        unread={unread ?? 0}
        account={
          <form action={signOut} className="flex items-center justify-between gap-2">
            <span className="min-w-0">
              <span className="block truncate font-bold">{user.name}</span>
              <span className="text-sm text-ink-soft capitalize">{user.role}</span>
            </span>
            <button className="shrink-0 rounded-full px-3 py-2 text-sm font-bold text-orange-ink hover:bg-butter">Sign out</button>
          </form>
        }
      />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 print:p-0">
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </main>
    </div>
  );
}
