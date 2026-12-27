import type { Metadata } from "next";
import Link from "next/link";
import { Register } from "@/components/dashboard/register";
import { Card, Empty, PageHeader } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { param } from "@/lib/data/dashboard";
import { catalogImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Point of sale" };

export default async function PosPage({ searchParams }: PageProps<"/dashboard/pos">) {
  const user = await requireUser();
  const db = await createClient();
  const [{ data: events }, { data: products }, { data: settings }] = await Promise.all([
    db.from("events").select("id, name").eq("status", "active").order("starts_on").throwOnError(),
    db
      .from("products")
      .select("id, name, sku, price, category:categories!inner(name, slug), character:characters(name), stock:product_stock!inner(on_hand), images:product_images(path, sort_order)")
      .neq("status", "archived")
      .order("name")
      .order("sort_order", { referencedTable: "product_images" })
      .limit(1, { referencedTable: "product_images" })
      .limit(1000)
      .throwOnError(),
    db.from("business_settings").select("qris_image_path, qris_merchant_name").single().throwOnError(),
  ]);

  if (events.length === 0) {
    return (
      <>
        <PageHeader title="Point of sale" />
        <Card>
          <Empty title="No event is open for sales">
            <p>{user.isOwner ? "Create an event or set an existing one to Active to open the register." : "Ask an owner to open today's event."}</p>
            {user.isOwner && <Link href="/dashboard/events" className={buttonClass({}, "mt-5")}>Go to events</Link>}
          </Empty>
        </Card>
      </>
    );
  }

  const qris = settings.qris_image_path
    ? (await db.storage.from("business").createSignedUrl(settings.qris_image_path, 12 * 3600)).data?.signedUrl ?? null
    : null;
  return (
    <Register
      events={events}
      initialEventId={param((await searchParams).event)}
      cashier={user.name}
      qris={{ url: qris, merchant: settings.qris_merchant_name }}
      products={products.map((p) => ({
        id: p.id, name: p.name, sku: p.sku, price: p.price, onHand: p.stock.on_hand,
        category: p.category.name, categorySlug: p.category.slug, character: p.character?.name ?? "",
        image: p.images[0] ? catalogImageUrl(p.images[0].path) : null,
      }))}
    />
  );
}
