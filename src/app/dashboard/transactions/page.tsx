import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Card, Empty, filterControl, PageHeader, Pager, StatusBadge, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getEventOptions, getPage, isDate, isUuid, pageParam, param, queryString, searchTerm } from "@/lib/data/dashboard";
import { formatDateTime, formatRupiah, shiftDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Transactions" };
const SIZE = 50;
const statuses = ["completed", "cancelled", "partially_refunded", "refunded"] as const;
const methods = ["cash", "qris"] as const;

export default async function TransactionsPage({ searchParams }: PageProps<"/dashboard/transactions">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = searchTerm(param(params.q));
  const event = isUuid(param(params.event)) ? param(params.event) : "";
  const status = statuses.find((s) => s === param(params.status));
  const method = methods.find((m) => m === param(params.method));
  const date = isDate(param(params.date)) ? param(params.date) : "";
  const page = pageParam(params.page);
  const filtered = Boolean(q || event || status || method || date);

  let query = (await createClient())
    .from("transactions")
    .select("id, code, created_at, cashier_name, payment_method, status, total, refunded_total, event:events(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * SIZE, page * SIZE - 1);
  if (q) query = query.ilike("code", `%${q}%`);
  if (event) query = query.eq("event_id", event);
  if (status) query = query.eq("status", status);
  if (method) query = query.eq("payment_method", method);
  if (date) query = query.gte("created_at", `${date}T00:00:00+07:00`).lt("created_at", `${shiftDate(date, 1)}T00:00:00+07:00`);
  const [{ data: rows, count }, events] = await Promise.all([getPage(query, `/dashboard/transactions${queryString({ q, event, status, method, date })}`), getEventOptions()]);

  return (
    <>
      <PageHeader title="Transactions" description={user.isOwner ? undefined : "Sales you've recorded."} />
      <Form action="/dashboard/transactions" key={JSON.stringify(params)} className="mb-4 flex flex-wrap gap-2">
        <input type="search" name="q" defaultValue={q} placeholder="Transaction code" aria-label="Transaction code" className={`${filterControl} min-w-0 flex-1 sm:max-w-52`} />
        <input type="date" name="date" defaultValue={date} aria-label="Date" className={filterControl} />
        <select name="event" defaultValue={event} aria-label="Event" className={`${filterControl} max-w-full sm:max-w-60`}>
          <option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select name="method" defaultValue={method ?? ""} aria-label="Payment" className={filterControl}><option value="">Any payment</option><option value="cash">Cash</option><option value="qris">QRIS</option></select>
        <select name="status" defaultValue={status ?? ""} aria-label="Status" className={filterControl}>
          <option value="">Any status</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="partially_refunded">Partly refunded</option><option value="refunded">Refunded</option>
        </select>
        <button className={buttonClass({ variant: "secondary" })}>Filter</button>
        {filtered && <Link href="/dashboard/transactions" className={`${textLink} self-center px-2 py-2`}>Clear</Link>}
      </Form>
      <Card flush>
        {rows.length === 0 ? <Empty title={filtered ? "No transactions match" : "No transactions yet"}>{!filtered && "Sales from the register will appear here."}</Empty> : (
          <Table caption="Transactions" head={["Transaction", "Event", "Cashier", "Payment", { label: "Total", right: true }, "Status"]}>
            {rows.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap"><Link href={`/dashboard/transactions/${t.id}`} className={textLink}>{t.code}</Link><span className="block text-sm text-ink-soft">{formatDateTime(t.created_at)}</span></td>
                <td className="min-w-40">{t.event.name}</td>
                <td className="whitespace-nowrap">{t.cashier_name}</td>
                <td>{t.payment_method === "cash" ? "Cash" : "QRIS"}</td>
                <td className="text-right whitespace-nowrap"><span className={t.status === "cancelled" ? "text-ink-soft line-through" : "font-bold"}>{formatRupiah(t.total)}</span>{t.refunded_total > 0 && <span className="block text-sm text-bad">−{formatRupiah(t.refunded_total)}</span>}</td>
                <td><StatusBadge kind="sale" value={t.status} /></td>
              </tr>
            ))}
          </Table>
        )}
        <Pager page={page} total={count} size={SIZE} href={(n) => `/dashboard/transactions${queryString({ q, event, status, method, date, page: n })}`} />
      </Card>
    </>
  );
}
