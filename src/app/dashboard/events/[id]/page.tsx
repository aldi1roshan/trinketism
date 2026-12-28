import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEvent, deleteExpense, saveExpense, setEventStatus } from "@/actions/events";
import { EventForm } from "@/components/dashboard/event-form";
import { ProfitStatement } from "@/components/dashboard/profit-statement";
import { Card, Empty, PageHeader, Stat, StatRow, StatusBadge, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, Input, RupiahInput, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { requireUser } from "@/lib/auth";
import { getBreakdown, getSummary, isUuid } from "@/lib/data/dashboard";
import { formatDate, formatDateRange, formatNumber, formatRupiah, jakartaToday } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Event" };
const expenseLabels = { booth_rent: "Booth rent", transport: "Transport", staffing: "Staffing", meals: "Meals", packaging: "Packaging", marketing: "Marketing", other: "Other" };
const next = {
  planned: [["active", "Open for sales", "primary"], ["cancelled", "Cancel event", "secondary"]],
  active: [["completed", "Close event", "primary"]],
  completed: [["active", "Reopen for sales", "secondary"]],
  cancelled: [["planned", "Restore event", "secondary"]],
} as const;

export default async function EventPage({ params }: PageProps<"/dashboard/events/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = await createClient();
  const { data: event } = await db.from("events").select("*").eq("id", id).maybeSingle().throwOnError();
  if (!event) notFound();

  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{event.name} <StatusBadge kind="event" value={event.status} /></span>}
        description={`${formatDateRange(event.starts_on, event.ends_on)} at ${event.location}${event.booth ? `, booth ${event.booth}` : ""}`}
        back={{ href: "/dashboard/events", label: "Events" }}
        actions={
          <>
            {event.status === "active" && <Link href={`/dashboard/pos?event=${id}`} className={buttonClass()}>Open register</Link>}
            <Link href={`/dashboard/transactions?event=${id}`} className={buttonClass({ variant: "secondary" })}>Transactions</Link>
            {user.isOwner && <Modal title="Edit event" trigger="Edit" triggerClass={buttonClass({ variant: "secondary" })}><EventForm event={event} /></Modal>}
          </>
        }
      />
      {user.isOwner ? <OwnerView event={event} /> : event.notes && <Card title="Notes"><p className="whitespace-pre-line">{event.notes}</p></Card>}
    </>
  );
}

async function OwnerView({ event }: { event: { id: string; status: keyof typeof next; notes: string; starts_on: string } }) {
  const db = await createClient();
  const [summary, products, { data: expenses }] = await Promise.all([
    getSummary({ eventId: event.id }),
    getBreakdown("product", { eventId: event.id }),
    db.from("event_expenses").select("*").eq("event_id", event.id).order("spent_on").order("created_at").throwOnError(),
  ]);
  return (
    <div className="space-y-5">
      <StatRow>
        <Stat label="Revenue" value={formatRupiah(summary.revenue)} note={`${formatNumber(summary.transactions)} sales, ${formatNumber(summary.units_sold)} units`} />
        <Stat label="Net profit" value={formatRupiah(summary.net_profit)} tone={summary.net_profit < 0 ? "bad" : undefined} note="After HPP and expenses" />
        <Stat label="Cash" value={formatRupiah(summary.cash_revenue)} note="Expected in the drawer, after refunds" />
        <Stat label="QRIS" value={formatRupiah(summary.qris_revenue)} note="Compare with GoPay Business" />
      </StatRow>
      <div className="grid items-start gap-5 xl:grid-cols-[22rem_1fr]">
        <div className="space-y-5">
          <Card title="Profit"><ProfitStatement s={summary} /></Card>
          <Card title="Event status">
            <div className="space-y-3">
              {next[event.status].map(([status, label, variant]) => (
                <ActionForm key={status} action={setEventStatus} submitLabel={label} submitVariant={variant}>
                  <input type="hidden" name="id" value={event.id} />
                  <input type="hidden" name="status" value={status} />
                </ActionForm>
              ))}
              <p className="text-sm text-ink-soft">{event.status === "active" ? "Closing stops new sales. You can reopen it later." : "Sales are only possible while an event is active."}</p>
              <Modal title="Delete this event?" trigger="Delete event" triggerClass={buttonClass({ variant: "ghost", size: "sm" }, "text-bad")}>
                <ActionForm action={deleteEvent} submitLabel="Delete event" submitVariant="danger"><input type="hidden" name="id" value={event.id} /><p>Only events without sales or expenses can be deleted.</p></ActionForm>
              </Modal>
            </div>
          </Card>
          {event.notes && <Card title="Notes"><p className="whitespace-pre-line">{event.notes}</p></Card>}
        </div>
        <div className="min-w-0 space-y-5">
          <Card title="Expenses" flush actions={<ExpenseForm eventId={event.id} />}>
            {expenses.length === 0 ? <Empty title="No expenses recorded">Add booth rent, transport and other costs to see the real profit.</Empty> : (
              <Table caption="Event expenses" head={["Expense", "Date", { label: "Amount", right: true }, ""]}>
                {expenses.map((x) => (
                  <tr key={x.id}>
                    <td className="min-w-40"><span className="font-bold">{expenseLabels[x.category]}</span><span className="block text-sm text-ink-soft">{x.description}</span></td>
                    <td className="whitespace-nowrap">{formatDate(x.spent_on)}</td>
                    <td className="text-right whitespace-nowrap">{formatRupiah(x.amount)}</td>
                    <td className="text-right"><ExpenseForm eventId={event.id} expense={x} /></td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <Card title="Products sold" flush>
            {products.length === 0 ? <Empty title="Nothing sold yet" /> : (
              <Table caption="Products sold at this event" head={["Product", { label: "Units", right: true }, { label: "Revenue", right: true }, { label: "Gross profit", right: true }]}>
                {products.map((p, i) => (
                  <tr key={i}><td className="min-w-40 font-bold">{p.label}</td><td className="text-right">{p.units}</td><td className="text-right whitespace-nowrap">{formatRupiah(p.revenue)}</td><td className="text-right whitespace-nowrap">{formatRupiah(p.gross_profit)}</td></tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function ExpenseForm({ eventId, expense }: { eventId: string; expense?: { id: string; category: string; description: string; amount: number; spent_on: string } }) {
  return (
    <Modal title={expense ? "Edit expense" : "Add expense"} trigger={expense ? "Edit" : "Add expense"} triggerClass={expense ? textLink : buttonClass({ size: "sm" })}>
      <ActionForm action={saveExpense} submitLabel="Save expense" idempotent>
        <input type="hidden" name="event_id" value={eventId} />
        <input type="hidden" name="id" value={expense?.id ?? ""} />
        <Select name="category" label="Category" defaultValue={expense?.category}>{Object.entries(expenseLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        <div className="grid gap-4 sm:grid-cols-2">
          <RupiahInput name="amount" label="Amount (Rp)" defaultValue={expense ? formatNumber(expense.amount) : ""} />
          <Input name="spent_on" label="Date" type="date" defaultValue={expense?.spent_on ?? jakartaToday()} />
        </div>
        <Input name="description" label="Description" optional defaultValue={expense?.description} maxLength={200} />
      </ActionForm>
      {expense && (
        <ActionForm action={deleteExpense} submitLabel="Delete expense" submitVariant="danger" className="mt-6 border-t border-line pt-5"><input type="hidden" name="id" value={expense.id} /></ActionForm>
      )}
    </Modal>
  );
}
