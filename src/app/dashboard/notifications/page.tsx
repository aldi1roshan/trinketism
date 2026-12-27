import { Ban, PackageMinus, PackageX, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { markNotificationsRead } from "@/actions/sales";
import { Card, Empty, PageHeader, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notifications" };
const icons: Record<string, typeof Ban> = { low_stock: PackageMinus, out_of_stock: PackageX, sale_cancelled: Ban, sale_refunded: Undo2 };

export default async function NotificationsPage() {
  await requireUser();
  const { data } = await (await createClient())
    .from("notifications").select("id, type, title, body, link, created_at, reads:notification_reads(notification_id)").order("id", { ascending: false }).limit(100).throwOnError();
  const unread = data.some((n) => n.reads.length === 0);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications" actions={unread && <form action={markNotificationsRead}><button className={buttonClass({ variant: "secondary" })}>Mark all as read</button></form>} />
      <Card flush>
        {data.length === 0 ? <Empty title="You're all caught up">Low stock, sold-out items, cancellations and refunds will show up here.</Empty> : (
          <ul>
            {data.map((n) => {
              const Icon = icons[n.type] ?? PackageMinus;
              const isNew = n.reads.length === 0;
              return (
                <li key={n.id} className={`flex gap-4 border-t border-line px-5 py-4 first:border-0 ${isNew ? "bg-peach/30" : ""}`}>
                  <Icon className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
                  <div>
                    <p>{n.link ? <Link href={n.link} className={textLink}>{n.title}</Link> : <strong>{n.title}</strong>}{isNew && <span className="ml-2 text-xs font-extrabold text-orange-ink">New</span>}</p>
                    <p>{n.body}</p>
                    <p className="text-sm text-ink-soft">{formatDateTime(n.created_at)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
