import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProduct } from "@/actions/products";
import { ProductImages } from "@/components/dashboard/image-manager";
import { ProductForm } from "@/components/dashboard/product-form";
import { StockActions } from "@/components/dashboard/stock-actions";
import { Card, PageHeader, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { requireOwner } from "@/lib/auth";
import { getGroups, isUuid } from "@/lib/data/dashboard";
import { formatRupiah } from "@/lib/format";
import { catalogImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/dashboard/products/[id]">) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = await createClient();
  const [{ data: product }, groups, { data: others }] = await Promise.all([
    db.from("products").select("*, images:product_images(id, path, sort_order), stock:product_stock(on_hand, low_stock_threshold), cost:product_costs(avg_cost)").eq("id", id).order("sort_order", { referencedTable: "product_images" }).maybeSingle().throwOnError(),
    getGroups(),
    db.from("products").select("id, name, sku").neq("id", id).neq("status", "archived").order("name").limit(1000).throwOnError(),
  ]);
  if (!product) notFound();
  const created = (await searchParams).created === "1";
  const avgCost = Number(product.cost?.avg_cost ?? 0);

  return (
    <>
      <PageHeader
        title={product.name}
        back={{ href: "/dashboard/products", label: "Products" }}
        actions={product.status === "published" && <Link href={`/products/${product.slug}`} target="_blank" className={buttonClass({ variant: "secondary" })}>View on website</Link>}
      />
      {created && <p role="status" className="mb-5 rounded-md bg-good-soft px-4 py-3 font-semibold text-good">Product created. Add photos and receive stock to finish setting it up.</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
        <Card title="Details"><ProductForm key={product.id} product={product} characters={groups.characters} categories={groups.categories} /></Card>
        <div className="space-y-5">
          <Card title="Photos"><ProductImages productId={product.id} characterName={groups.characters.find((c) => c.id === product.character_id)?.name} otherProducts={others} images={product.images.map((i) => ({ id: i.id, url: catalogImageUrl(i.path) }))} /></Card>
          <Card title="Stock and cost" actions={<Link href={`/dashboard/inventory/${product.id}`} className={textLink}>History</Link>}>
            <dl className="mb-4 grid grid-cols-2 gap-y-2 tabular-nums">
              <dt className="text-ink-soft">On hand</dt><dd className="text-right font-bold">{product.stock?.on_hand ?? 0}</dd>
              <dt className="text-ink-soft">Average cost (HPP)</dt><dd className="text-right font-bold">{formatRupiah(avgCost)}</dd>
              <dt className="text-ink-soft">Margin per unit</dt><dd className="text-right font-bold">{avgCost > 0 ? formatRupiah(product.price - avgCost) : "Unknown until stocked"}</dd>
            </dl>
            <StockActions product={{ id: product.id, name: product.name, onHand: product.stock?.on_hand ?? 0, threshold: product.stock?.low_stock_threshold ?? 0 }} />
          </Card>
          <Modal title="Delete this product?" trigger="Delete product" triggerClass={buttonClass({ variant: "ghost", size: "sm" }, "text-bad")}>
            <ActionForm action={deleteProduct} submitLabel="Delete product" submitVariant="danger">
              <input type="hidden" name="id" value={product.id} />
              <p>This removes it and its photos for good. Products with stock or sales history can only be archived.</p>
            </ActionForm>
          </Modal>
        </div>
      </div>
    </>
  );
}
