import type { Metadata } from "next";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { CategoryArt } from "@/components/brand/category-art";
import { Badge, Card, Empty, filterControl, PageHeader, Pager, StatusBadge, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getPage, pageParam, param, queryString, searchTerm } from "@/lib/data/dashboard";
import { formatRupiah } from "@/lib/format";
import { catalogImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Products" };
const SIZE = 50;
const statuses = ["draft", "published", "archived"] as const;

export default async function ProductsPage({ searchParams }: PageProps<"/dashboard/products">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = searchTerm(param(params.q));
  const status = statuses.find((s) => s === param(params.status));
  const noPhoto = param(params.photos) === "missing" ? "missing" : undefined;
  const page = pageParam(params.page);

  let query = (await createClient())
    .from("products")
    .select("id, name, sku, price, status, availability, character:characters(name), category:categories!inner(name, slug), stock:product_stock(on_hand), images:product_images(path, sort_order)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .order("sort_order", { referencedTable: "product_images" })
    .limit(1, { referencedTable: "product_images" })
    .range((page - 1) * SIZE, page * SIZE - 1);
  if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
  if (status) query = query.eq("status", status);
  if (noPhoto) query = query.is("images", null);
  const { data: products, count } = await getPage(query, `/dashboard/products${queryString({ q, status, photos: noPhoto })}`);

  return (
    <>
      <PageHeader
        title="Products"
        actions={user.isOwner && (
          <>
            <Link href="/dashboard/products/groups" className={buttonClass({ variant: "secondary" })}>Characters and types</Link>
            <Link href="/dashboard/products/new" className={buttonClass()}>Add product</Link>
          </>
        )}
      />
      <Form action="/dashboard/products" className="mb-4 flex flex-wrap gap-2">
        <input type="search" name="q" key={q} defaultValue={q} placeholder="Name or SKU" aria-label="Search products" className={`${filterControl} min-w-0 flex-1 sm:max-w-xs`} />
        <select name="status" key={status} defaultValue={status ?? ""} aria-label="Visibility" className={filterControl}>
          <option value="">All</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select name="photos" key={`photos-${noPhoto}`} defaultValue={noPhoto ?? ""} aria-label="Photos" className={filterControl}>
          <option value="">Any photos</option>
          <option value="missing">No photo yet</option>
        </select>
        <button className={buttonClass({ variant: "secondary" })}>Filter</button>
      </Form>
      <Card flush>
        {products.length === 0 ? (
          <Empty title={q || status || noPhoto ? "No products match" : "No products yet"}>
            {!q && !status && !noPhoto && (user.isOwner ? "Add your first product, then receive stock for it under Inventory." : "Products will appear here once an owner adds them.")}
          </Empty>
        ) : (
          <Table caption="Products" head={["Product", "Type", { label: "Price", right: true }, { label: "In stock", right: true }, "Status"]}>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="flex min-w-56 items-center gap-3">
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-butter">
                      {p.images[0] ? <Image src={catalogImageUrl(p.images[0].path)} alt="" fill sizes="44px" className="object-cover" /> : <CategoryArt slug={p.category.slug} className="p-1.5" />}
                    </span>
                    <span>
                      {user.isOwner ? <Link href={`/dashboard/products/${p.id}`} className={textLink}>{p.name}</Link> : <span className="font-bold">{p.name}</span>}
                      <span className="block text-sm text-ink-soft">{p.sku}</span>
                    </span>
                  </div>
                </td>
                <td className="whitespace-nowrap">{p.category.name}<span className="block text-sm text-ink-soft">{p.character?.name}</span></td>
                <td className="text-right whitespace-nowrap">{formatRupiah(p.price)}</td>
                <td className="text-right">{p.stock?.on_hand ?? 0}</td>
                <td><div className="flex flex-wrap gap-1"><StatusBadge kind="product" value={p.status} />{p.availability === "pre_order" && <Badge tone="warn">Pre-order</Badge>}</div></td>
              </tr>
            ))}
          </Table>
        )}
        <Pager page={page} total={count} size={SIZE} href={(n) => `/dashboard/products${queryString({ q, status, photos: noPhoto, page: n })}`} />
      </Card>
    </>
  );
}
