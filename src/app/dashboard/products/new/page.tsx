import type { Metadata } from "next";
import { ProductForm } from "@/components/dashboard/product-form";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { requireOwner } from "@/lib/auth";
import { getGroups } from "@/lib/data/dashboard";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireOwner();
  const { characters, categories } = await getGroups();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Add product" back={{ href: "/dashboard/products", label: "Products" }} description="You can add photos and stock after creating it." />
      <Card><ProductForm characters={characters} categories={categories} /></Card>
    </div>
  );
}
