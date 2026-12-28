import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StockActions } from "@/components/dashboard/stock-actions";
import { Card, Empty, PageHeader, Pager, Stat, StatRow, Table, textLink } from "@/components/dashboard/ui";
import { requireOwner } from "@/lib/auth";
import { getPage, isUuid, pageParam } from "@/lib/data/dashboard";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Stock history" };
const SIZE = 50;
const types = { receive: "Received", sale: "Sold", cancel_return: "Returned (cancelled sale)", refund_return: "Returned (refund)", adjustment: "Adjusted" };

export default async function StockHistoryPage({ params, searchParams }: PageProps<"/dashboard/inventory/[id]">) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const page = pageParam((await searchParams).page);
  const db = await createClient();
  const [{ data: product }, { data: movements, count }] = await Promise.all([
    db.from("products").select("id, name, stock:product_stock(on_hand, low_stock_threshold), cost:product_costs(avg_cost)").eq("id", id).maybeSingle().throwOnError(),
    getPage(db.from("stock_movements").select("*, by:profiles(full_name, email)", { count: "exact" }).eq("product_id", id).order("id", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1), `/dashboard/inventory/${id}`),
  ]);
  if (!product) notFound();
  const onHand = product.stock?.on_hand ?? 0;
  const threshold = product.stock?.low_stock_threshold ?? 0;

  return (
    <>
      <PageHeader title={product.name} back={{ href: "/dashboard/inventory", label: "Inventory" }} actions={<StockActions product={{ id, name: product.name, onHand, threshold }} />} />
      <div className="mb-5"><StatRow>
        <Stat label="On hand" value={onHand} />
        <Stat label="Average cost (HPP)" value={formatRupiah(Number(product.cost?.avg_cost ?? 0))} />
        <Stat label="Low stock alert at" value={threshold} />
      </StatRow></div>
      <Card title="Stock history" flush>
        {movements.length === 0 ? <Empty title="No stock movements yet">Receive stock to get started.</Empty> : (
          <Table caption="Stock movements" head={["When", "What", { label: "Change", right: true }, { label: "Balance", right: true }, { label: "Unit cost", right: true }, { label: "Average after", right: true }, "By"]}>
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{formatDateTime(m.created_at)}</td>
                <td className="min-w-44">
                  {types[m.type]}
                  <span className="block text-sm text-ink-soft">{m.transaction_id ? <Link href={`/dashboard/transactions/${m.transaction_id}`} className={textLink}>{m.note}</Link> : m.note}</span>
                </td>
                <td className={`text-right font-extrabold ${m.quantity > 0 ? "text-good" : ""}`}>{m.quantity > 0 ? `+${m.quantity}` : `−${-m.quantity}`}</td>
                <td className="text-right">{m.balance_after}</td>
                <td className="text-right whitespace-nowrap">{formatRupiah(Number(m.unit_cost))}</td>
                <td className="text-right whitespace-nowrap">{formatRupiah(Number(m.avg_cost_after))}</td>
                <td className="whitespace-nowrap">{m.by?.full_name || m.by?.email || "System"}</td>
              </tr>
            ))}
          </Table>
        )}
        <Pager page={page} total={count} size={SIZE} href={(n) => `/dashboard/inventory/${id}?page=${n}`} />
      </Card>
    </>
  );
}
