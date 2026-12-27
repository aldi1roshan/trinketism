import Link from "next/link";
import { DailyChart } from "@/components/dashboard/daily-chart";
import { Badge, Card, Empty, PageHeader, Stat, StatRow, StatusBadge, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { type CurrentUser, requireUser } from "@/lib/auth";
import { getDaily, getSummary } from "@/lib/data/dashboard";
import { formatDateRange, formatDateTime, formatNumber, formatRupiah, jakartaToday, shiftDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function OverviewPage() {
  const user = await requireUser();
  const db = await createClient();
  const today = jakartaToday();
  const [{ data: events }, { data: low }, { data: recent }] = await Promise.all([
    db.from("events").select("id, name, location, starts_on, ends_on, status").in("status", ["active", "planned"]).gte("ends_on", shiftDate(today, -7)).order("status", { ascending: false }).order("starts_on").limit(4).throwOnError(),
    db.from("products").select("id, name, stock:product_stock!inner(on_hand, is_low)").eq("status", "published").eq("availability", "ready_stock").eq("product_stock.is_low", true).order("name").limit(6).throwOnError(),
    db.from("transactions").select("id, code, created_at, total, status, cashier_name, payment_method").order("created_at", { ascending: false }).limit(6).throwOnError(),
  ]);
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} actions={<Link href="/dashboard/pos" className={buttonClass()}>Open register</Link>} />
      <div className="space-y-5">
        {user.isOwner ? <OwnerFigures today={today} /> : <StaffFigures user={user} today={today} />}
        <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
          <Card title="Latest sales" flush actions={<Link href="/dashboard/transactions" className={textLink}>All sales</Link>}>
            {recent.length === 0 ? <Empty title="No sales yet">They&apos;ll show up here as soon as the register is used.</Empty> : (
              <Table caption="Latest sales" head={["Transaction", "Cashier", { label: "Total", right: true }, "Status"]}>
                {recent.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap"><Link href={`/dashboard/transactions/${t.id}`} className={textLink}>{t.code}</Link><span className="block text-sm text-ink-soft">{formatDateTime(t.created_at)}</span></td>
                    <td>{t.cashier_name}</td>
                    <td className="text-right font-bold whitespace-nowrap">{formatRupiah(t.total)}</td>
                    <td><StatusBadge kind="sale" value={t.status} /></td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <div className="space-y-5">
            <Card title="Events" flush actions={<Link href="/dashboard/events" className={textLink}>All events</Link>}>
              {events.length === 0 ? <Empty title="Nothing planned">{user.isOwner && <Link href="/dashboard/events/new" className={textLink}>Add an event</Link>}</Empty> : (
                <ul>{events.map((e) => (
                  <li key={e.id} className="border-t border-line px-5 py-3 first:border-0">
                    <div className="flex items-center justify-between gap-3"><Link href={`/dashboard/events/${e.id}`} className={textLink}>{e.name}</Link><StatusBadge kind="event" value={e.status} /></div>
                    <p className="text-sm text-ink-soft">{formatDateRange(e.starts_on, e.ends_on)}, {e.location}</p>
                  </li>
                ))}</ul>
              )}
            </Card>
            <Card title="Needs restocking" flush actions={<Link href="/dashboard/inventory" className={textLink}>Inventory</Link>}>
              {low.length === 0 ? <Empty title="Stock looks healthy" /> : (
                <ul>{low.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 first:border-0">
                    <span className="font-bold">{p.name}</span>
                    {p.stock.on_hand === 0 ? <Badge tone="bad">Sold out</Badge> : <Badge tone="warn">{p.stock.on_hand} left</Badge>}
                  </li>
                ))}</ul>
              )}
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}

async function OwnerFigures({ today }: { today: string }) {
  const from = shiftDate(today, -29);
  const [day, month, daily] = await Promise.all([getSummary({ from: today, to: today }), getSummary({ from, to: today }), getDaily({ from, to: today })]);
  return (
    <>
      <StatRow>
        <Stat label="Revenue today" value={formatRupiah(day.revenue)} note={`${formatNumber(day.transactions)} sales`} />
        <Stat label="Revenue, 30 days" value={formatRupiah(month.revenue)} note={`${formatNumber(month.units_sold)} units`} />
        <Stat label="Gross profit, 30 days" value={formatRupiah(month.gross_profit)} note="After HPP" />
        <Stat label="Net profit, 30 days" value={formatRupiah(month.net_profit)} tone={month.net_profit < 0 ? "bad" : undefined} note="After event expenses" />
      </StatRow>
      <Card title="Revenue by day, last 30 days" actions={<Link href="/dashboard/reports" className={textLink}>Reports</Link>}><DailyChart days={daily} /></Card>
    </>
  );
}

async function StaffFigures({ user, today }: { user: CurrentUser; today: string }) {
  const { data } = await (await createClient())
    .from("transactions").select("total, refunded_total, payment_method").eq("cashier_id", user.id).neq("status", "cancelled").gte("created_at", `${today}T00:00:00+07:00`).throwOnError();
  const sum = (method?: string) => data.filter((t) => !method || t.payment_method === method).reduce((n, t) => n + t.total - t.refunded_total, 0);
  return (
    <StatRow>
      <Stat label="Your sales today" value={data.length} />
      <Stat label="Your total today" value={formatRupiah(sum())} />
      <Stat label="Cash" value={formatRupiah(sum("cash"))} />
      <Stat label="QRIS" value={formatRupiah(sum("qris"))} />
    </StatRow>
  );
}
