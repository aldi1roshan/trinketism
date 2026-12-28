import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cancelSale, refundSale } from "@/actions/sales";
import { Logo } from "@/components/brand/logo";
import { PrintButton } from "@/components/dashboard/print-button";
import { Card, PageHeader, StatusBadge } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/data/dashboard";
import { formatDateTime, formatRupiah, TIME_ZONE } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Transaction" };
const dayIn = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

export default async function TransactionPage({ params }: PageProps<"/dashboard/transactions/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = await createClient();
  const [{ data: tx }, { data: settings }, costs] = await Promise.all([
    db
      .from("transactions")
      .select("*, event:events(name, location), verifier:profiles!transactions_qris_verified_by_fkey(full_name, email), canceller:profiles!transactions_cancelled_by_fkey(full_name, email), items:transaction_items(id, product_name, product_sku, quantity, unit_price, line_total, refunded_quantity), refunds(id, amount, reason, refunded_by_name, created_at, items:refund_items(id, quantity, restocked, item:transaction_items(product_name)))")
      .eq("id", id)
      .order("product_name", { referencedTable: "transaction_items" })
      .order("created_at", { referencedTable: "refunds" })
      .maybeSingle()
      .throwOnError(),
    db.from("business_settings").select("receipt_footer, staff_can_cancel_own").single().throwOnError(),
    user.isOwner ? db.rpc("get_sale_costs", { p_transaction_id: id }).throwOnError() : null,
  ]);
  if (!tx) notFound();

  const costOf = new Map(costs?.data.map((c) => [c.item_id, Number(c.unit_cost)]));
  const cogs = tx.items.reduce((sum, i) => sum + (costOf.get(i.id) ?? 0) * i.quantity, 0);
  const canCancel = tx.status === "completed" && (user.isOwner || (settings.staff_can_cancel_own && tx.cashier_id === user.id && dayIn(new Date(tx.created_at)) === dayIn(new Date())));
  const canRefund = user.isOwner && (tx.status === "completed" || tx.status === "partially_refunded");

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{tx.code} <StatusBadge kind="sale" value={tx.status} /></span>}
        back={{ href: "/dashboard/transactions", label: "Transactions" }}
        actions={
          <>
            <PrintButton />
            {canRefund && (
              <Modal title="Refund items" trigger="Refund" triggerClass={buttonClass({ variant: "secondary" })}>
                <p className="mb-4 text-ink-soft">Return the money by {tx.payment_method === "cash" ? "cash" : "transfer or GoPay"} yourself; this records it.</p>
                <ActionForm action={refundSale} submitLabel="Record refund" submitVariant="danger" idempotent>
                  <input type="hidden" name="id" value={tx.id} />
                  <ul className="space-y-3">
                    {tx.items.filter((i) => i.refunded_quantity < i.quantity).map((i) => (
                      <li key={i.id} className="rounded-md border border-line p-3">
                        <div className="flex items-center justify-between gap-3">
                          <span><span className="font-bold">{i.product_name}</span><span className="block text-sm text-ink-soft">{formatRupiah(i.unit_price)} each</span></span>
                          <select name={`qty:${i.id}`} aria-label={`Quantity of ${i.product_name} to refund`} className="min-h-11 rounded-md border-2 border-line-strong bg-paper px-3">
                            {Array.from({ length: i.quantity - i.refunded_quantity + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </div>
                        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" name={`restock:${i.id}`} defaultChecked className="size-5 accent-orange-ink" /> Can be sold again, return to stock</label>
                      </li>
                    ))}
                  </ul>
                  <Input name="reason" label="Reason" maxLength={300} />
                </ActionForm>
              </Modal>
            )}
            {canCancel && (
              <Modal title={`Cancel ${tx.code}?`} trigger="Cancel sale" triggerClass={buttonClass({ variant: "ghost" }, "text-bad")}>
                <ActionForm action={cancelSale} submitLabel="Cancel this sale" submitVariant="danger">
                  <input type="hidden" name="id" value={tx.id} />
                  <p>All items go back into stock and {formatRupiah(tx.total)} is removed from revenue. The record stays, marked as cancelled.</p>
                  <Input name="reason" label="Reason" maxLength={300} />
                </ActionForm>
              </Modal>
            )}
          </>
        }
      />

      <div className="grid items-start gap-5 md:grid-cols-[1fr_17rem] print:block">
        <Card className="print:border-0">
          <div className="mb-4 hidden text-center print:block">
            <Logo size={120} eager className="mx-auto mb-2" />
            <p>{tx.event.name}, {tx.event.location}</p>
            <p>{tx.code}</p>
            <p>{formatDateTime(tx.created_at)}, cashier {tx.cashier_name}</p>
            {tx.status !== "completed" && <p className="font-bold uppercase">{tx.status.replace("_", " ")}</p>}
          </div>
          <ul className="tabular-nums">
            {tx.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 border-b border-line py-3 first:pt-0">
                <span>
                  <span className="font-bold">{i.product_name}</span>
                  <span className="block text-sm text-ink-soft">{i.quantity} × {formatRupiah(i.unit_price)}<span className="print:hidden"> · {i.product_sku}{costs && ` · HPP ${formatRupiah(costOf.get(i.id) ?? 0)}`}</span></span>
                  {i.refunded_quantity > 0 && <span className="text-sm font-bold text-bad">{i.refunded_quantity} refunded</span>}
                </span>
                <span className="font-bold whitespace-nowrap">{formatRupiah(i.line_total ?? 0)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 tabular-nums">
            <Row label="Total" strong>{formatRupiah(tx.total)}</Row>
            {tx.payment_method === "cash" ? <><Row label="Cash received">{formatRupiah(tx.cash_received ?? 0)}</Row><Row label="Change">{formatRupiah(tx.change_due ?? 0)}</Row></> : <Row label="Paid by">QRIS</Row>}
            {tx.refunded_total > 0 && <Row label="Refunded">−{formatRupiah(tx.refunded_total)}</Row>}
          </dl>
          <p className="mt-6 hidden text-center print:block">{settings.receipt_footer}</p>
        </Card>
        <div className="space-y-5 print:hidden">
          <Card title="Details">
            <dl className="space-y-3">
              <Detail label="Event">{tx.event.name}</Detail>
              <Detail label="Cashier">{tx.cashier_name}</Detail>
              <Detail label="Recorded">{formatDateTime(tx.created_at)}</Detail>
              {tx.qris_verified_at && <Detail label="QRIS checked in GoPay Business by">{tx.verifier?.full_name || tx.verifier?.email || tx.cashier_name}{tx.qris_reference && <span className="block text-sm text-ink-soft">Ref. {tx.qris_reference}</span>}</Detail>}
              {costs && tx.status !== "cancelled" && <Detail label="Gross profit at sale">{formatRupiah(tx.total - cogs)}</Detail>}
            </dl>
          </Card>
          {(tx.cancelled_at || tx.refunds.length > 0) && (
            <Card title="History">
              <ul className="space-y-4">
                {tx.cancelled_at && <li><p className="font-bold">Cancelled{tx.canceller && ` by ${tx.canceller.full_name || tx.canceller.email}`}</p><p>{tx.cancel_reason}</p><p className="text-sm text-ink-soft">{formatDateTime(tx.cancelled_at)}</p></li>}
                {tx.refunds.map((r) => (
                  <li key={r.id}>
                    <p className="font-bold">{formatRupiah(r.amount)} refunded by {r.refunded_by_name}</p>
                    <p>{r.reason}</p>
                    <ul className="text-sm text-ink-soft">{r.items.map((ri) => <li key={ri.id}>{ri.quantity} × {ri.item.product_name}, {ri.restocked ? "returned to stock" : "not restocked"}</li>)}</ul>
                    <p className="text-sm text-ink-soft">{formatDateTime(r.created_at)}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
const Row = ({ label, strong, children }: { label: string; strong?: boolean; children: React.ReactNode }) => (
  <div className={`flex justify-between ${strong ? "text-lg font-extrabold" : ""}`}><dt>{label}</dt><dd>{children}</dd></div>
);
const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><dt className="text-sm text-ink-soft">{label}</dt><dd className="font-bold">{children}</dd></div>
);
