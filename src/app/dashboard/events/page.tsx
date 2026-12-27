import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHeader, StatusBadge, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { formatDateRange, formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Events" };

export default async function EventsPage() {
  const user = await requireUser();
  const db = await createClient();
  const [{ data: events }, reports] = await Promise.all([
    db.from("events").select("id, name, location, booth, starts_on, ends_on, status").order("starts_on", { ascending: false }).limit(200).throwOnError(),
    user.isOwner ? db.rpc("report_events").throwOnError() : null,
  ]);
  const byId = new Map(reports?.data.map((r) => [r.event_id, r]));
  return (
    <>
      <PageHeader title="Events" description="Every sale belongs to an event." actions={user.isOwner && <Link href="/dashboard/events/new" className={buttonClass()}>Add event</Link>} />
      <Card flush>
        {events.length === 0 ? (
          <Empty title="No events yet">{user.isOwner ? "Add your next bazaar, then set it to Active to start selling." : "An owner needs to add an event first."}</Empty>
        ) : (
          <Table caption="Events" head={["Event", "Dates", "Status", ...(user.isOwner ? [{ label: "Revenue", right: true }, { label: "Net profit", right: true }] : [])]}>
            {events.map((e) => {
              const r = byId.get(e.id);
              return (
                <tr key={e.id}>
                  <td className="min-w-52"><Link href={`/dashboard/events/${e.id}`} className={textLink}>{e.name}</Link><span className="block text-sm text-ink-soft">{e.location}{e.booth && `, ${e.booth}`}</span></td>
                  <td className="whitespace-nowrap">{formatDateRange(e.starts_on, e.ends_on)}</td>
                  <td><StatusBadge kind="event" value={e.status} /></td>
                  {user.isOwner && <>
                    <td className="text-right whitespace-nowrap">{formatRupiah(r?.revenue ?? 0)}</td>
                    <td className={`text-right font-bold whitespace-nowrap ${(r?.net_profit ?? 0) < 0 ? "text-bad" : ""}`}>{formatRupiah(r?.net_profit ?? 0)}</td>
                  </>}
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}
