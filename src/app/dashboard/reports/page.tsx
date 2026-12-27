import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { DailyChart } from "@/components/dashboard/daily-chart";
import { ProfitStatement } from "@/components/dashboard/profit-statement";
import { Card, Empty, filterControl, PageHeader, Stat, StatRow, Table } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireOwner } from "@/lib/auth";
import { getBreakdown, getDaily, getEventOptions, getSummary, isDate, isUuid, param, queryString } from "@/lib/data/dashboard";
import { cx, formatNumber, formatRupiah, jakartaToday, shiftDate } from "@/lib/format";

export const metadata: Metadata = { title: "Reports" };
const dimensions = { product: "Product", character: "Character", category: "Type" } as const;

export default async function ReportsPage({ searchParams }: PageProps<"/dashboard/reports">) {
  await requireOwner();
  const params = await searchParams;
  const today = jakartaToday();
  let to = isDate(param(params.to)) ? param(params.to) : today;
  let from = isDate(param(params.from)) ? param(params.from) : shiftDate(to, -29);
  if (from > to) [from, to] = [to, from];
  if (from < shiftDate(to, -365)) from = shiftDate(to, -365);
  const event = isUuid(param(params.event)) ? param(params.event) : "";
  const by = (Object.keys(dimensions) as (keyof typeof dimensions)[]).find((d) => d === param(params.by)) ?? "product";
  const range = { from, to, eventId: event || undefined };
  const [summary, daily, breakdown, events] = await Promise.all([getSummary(range), getDaily(range), getBreakdown(by, range), getEventOptions()]);
  const link = (change: Record<string, string>) => `/dashboard/reports${queryString({ from, to, event, by, ...change })}`;
  const top = Math.max(1, ...breakdown.map((b) => b.revenue));

  return (
    <>
      <PageHeader title="Reports" actions={<a href={`/dashboard/reports/export${queryString({ from, to, event })}`} className={buttonClass({ variant: "secondary" })}>Download CSV</a>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[["Today", 0], ["7 days", 6], ["30 days", 29], ["90 days", 89]].map(([label, days]) => {
          const start = shiftDate(today, -Number(days));
          const active = from === start && to === today;
          return <Link key={label} href={link({ from: start, to: today })} aria-current={active ? "true" : undefined} className={cx("inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-bold", active ? "border-ink bg-ink text-cream" : "border-line bg-paper")}>{label}</Link>;
        })}
        <Form action="/dashboard/reports" key={`${from}${to}${event}`} className="flex flex-wrap items-center gap-2">
          <input type="date" name="from" defaultValue={from} max={today} aria-label="From" className={filterControl} />
          <span aria-hidden>to</span>
          <input type="date" name="to" defaultValue={to} max={today} aria-label="To" className={filterControl} />
          <select name="event" defaultValue={event} aria-label="Event" className={`${filterControl} max-w-full sm:max-w-56`}><option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
          <input type="hidden" name="by" value={by} />
          <button className={buttonClass({ variant: "secondary" })}>Apply</button>
        </Form>
      </div>
      <div className="space-y-5">
        <StatRow>
          <Stat label="Revenue" value={formatRupiah(summary.revenue)} note={`${formatNumber(summary.transactions)} sales, ${formatNumber(summary.units_sold)} units`} />
          <Stat label="Net profit" value={formatRupiah(summary.net_profit)} tone={summary.net_profit < 0 ? "bad" : undefined} />
          <Stat label="Cash" value={formatRupiah(summary.cash_revenue)} />
          <Stat label="QRIS" value={formatRupiah(summary.qris_revenue)} />
        </StatRow>
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
          <Card title="Revenue by day"><DailyChart days={daily} /></Card>
          <Card title="Profit"><ProfitStatement s={summary} /><p className="mt-3 text-sm text-ink-soft">Refunds count on the day they were made. Cancelled sales are left out. Expenses count on the date you entered.</p></Card>
        </div>
        <Card
          title="What sold" flush
          actions={<div className="flex gap-1">{Object.entries(dimensions).map(([key, label]) => <Link key={key} href={link({ by: key })} scroll={false} aria-current={by === key ? "true" : undefined} className={cx("rounded-full px-3 py-2 text-sm font-bold", by === key ? "bg-peach" : "text-ink-soft hover:bg-butter")}>{label}</Link>)}</div>}
        >
          {breakdown.length === 0 ? <Empty title="No sales in this period">Try a longer date range.</Empty> : (
            <Table caption={`Sales by ${dimensions[by].toLowerCase()}`} head={[dimensions[by], { label: "Units", right: true }, { label: "Revenue", right: true }, { label: "Gross profit", right: true }, { label: "Margin", right: true }]}>
              {breakdown.map((b, i) => (
                <tr key={i}>
                  <td className="w-2/5 min-w-44"><span className="font-bold">{b.label}</span><span className="mt-1.5 block h-2 rounded-r-[4px] bg-[#cf6a2b]" style={{ width: `${Math.max(0, b.revenue / top) * 100}%` }} aria-hidden /></td>
                  <td className="text-right">{formatNumber(b.units)}</td>
                  <td className="text-right whitespace-nowrap">{formatRupiah(b.revenue)}</td>
                  <td className="text-right whitespace-nowrap">{formatRupiah(b.gross_profit)}</td>
                  <td className="text-right">{b.revenue > 0 ? `${Math.round((b.gross_profit / b.revenue) * 100)}%` : "n/a"}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
