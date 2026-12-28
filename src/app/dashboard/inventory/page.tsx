import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { StockActions } from "@/components/dashboard/stock-actions";
import { Badge, Card, Empty, filterControl, PageHeader, Pager, Stat, StatRow, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getPage, pageParam, param, queryString, searchTerm } from "@/lib/data/dashboard";
import { formatNumber, formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inventory" };
const SIZE = 50;

export default async function InventoryPage({ searchParams }: PageProps<"/dashboard/inventory">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = searchTerm(param(params.q));
  const stock = ["low", "out"].find((s) => s === param(params.stock)) ?? "";
  const page = pageParam(params.page);
  const db = await createClient();

  let query = db
    .from("products")
    .select("id, name, sku, stock:product_stock!inner(on_hand, low_stock_threshold, is_low), cost:product_costs(avg_cost)", { count: "exact" })
    .neq("status", "archived")
    .order("name")
    .order("id")
    .range((page - 1) * SIZE, page * SIZE - 1);
  if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
  if (stock === "low") query = query.eq("product_stock.is_low", true).gt("product_stock.on_hand", 0);
  if (stock === "out") query = query.eq("product_stock.on_hand", 0);

  const [{ data: products, count }, value] = await Promise.all([
    getPage(query, `/dashboard/inventory${queryString({ q, stock })}`),
    user.isOwner ? db.rpc("report_inventory_value").single().throwOnError() : null,
  ]);

  return (
    <>
      <PageHeader title="Inventory" description="One central stock, shared by the website and every event." />
      {value && (
        <div className="mb-5">
          <StatRow>
            <Stat label="Units on hand" value={formatNumber(value.data.units)} />
            <Stat label="Stock value at cost" value={formatRupiah(value.data.cost_value)} />
            <Stat label="Stock value at selling price" value={formatRupiah(value.data.retail_value)} />
          </StatRow>
        </div>
      )}
      <Form action="/dashboard/inventory" className="mb-4 flex flex-wrap gap-2">
        <input type="search" name="q" key={q} defaultValue={q} placeholder="Name or SKU" aria-label="Search inventory" className={`${filterControl} min-w-0 flex-1 sm:max-w-xs`} />
        <select name="stock" key={stock} defaultValue={stock} aria-label="Stock level" className={filterControl}>
          <option value="">All levels</option><option value="low">Running low</option><option value="out">Sold out</option>
        </select>
        <button className={buttonClass({ variant: "secondary" })}>Filter</button>
      </Form>
      <Card flush>
        {products.length === 0 ? (
          <Empty title={q || stock ? "Nothing matches" : "No products to stock yet"}>{!q && !stock && "Add products first, then receive stock here."}</Empty>
        ) : (
          <Table caption="Stock levels" head={["Product", { label: "On hand", right: true }, ...(user.isOwner ? [{ label: "Average cost", right: true }, { label: "Value", right: true }, ""] : [])]}>
            {products.map((p) => {
              const { on_hand, low_stock_threshold, is_low } = p.stock;
              const avg = Number(p.cost?.avg_cost ?? 0);
              return (
                <tr key={p.id}>
                  <td className="min-w-48">
                    {user.isOwner ? <Link href={`/dashboard/inventory/${p.id}`} className={textLink}>{p.name}</Link> : <span className="font-bold">{p.name}</span>}
                    <span className="block text-sm text-ink-soft">{p.sku}</span>
                  </td>
                  <td className="text-right whitespace-nowrap">
                    {on_hand === 0 ? <Badge tone="bad">Sold out</Badge> : is_low && <Badge tone="warn">Low</Badge>} <span className="ml-1 text-lg font-extrabold">{on_hand}</span>
                  </td>
                  {user.isOwner && (
                    <>
                      <td className="text-right whitespace-nowrap">{formatRupiah(avg)}</td>
                      <td className="text-right whitespace-nowrap">{formatRupiah(avg * on_hand)}</td>
                      <td><div className="flex justify-end"><StockActions product={{ id: p.id, name: p.name, onHand: on_hand, threshold: low_stock_threshold }} /></div></td>
                    </>
                  )}
                </tr>
              );
            })}
          </Table>
        )}
        <Pager page={page} total={count} size={SIZE} href={(n) => `/dashboard/inventory${queryString({ q, stock, page: n })}`} />
      </Card>
    </>
  );
}
