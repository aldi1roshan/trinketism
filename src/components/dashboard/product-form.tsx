"use client";

import { useState } from "react";
import { saveProduct } from "@/actions/products";
import { ActionForm, Checkbox, Input, RupiahInput, Select, Textarea } from "@/components/ui/form";
import { formatNumber } from "@/lib/format";

type Option = { id: string; name: string };
export type ProductValues = {
  id: string; name: string; sku: string; slug: string; description: string; price: number;
  character_id: string | null; category_id: string; availability: string; preorder_note: string | null; status: string; is_featured: boolean;
};

export function ProductForm({ product, characters, categories }: { product?: ProductValues; characters: Option[]; categories: Option[] }) {
  const [availability, setAvailability] = useState(product?.availability ?? "ready_stock");
  return (
    <ActionForm action={saveProduct} submitLabel={product ? "Save product" : "Create product"}>
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <Input name="name" label="Name" defaultValue={product?.name} maxLength={140} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input name="sku" label="SKU" defaultValue={product?.sku} maxLength={40} hint="Your internal code. Must be unique." />
        <RupiahInput name="price" label="Selling price (Rp)" defaultValue={product ? formatNumber(product.price) : ""} />
        <Select name="category_id" label="Type" defaultValue={product?.category_id ?? ""}>
          <option value="" disabled>Choose…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select name="character_id" label="Character" optional defaultValue={product?.character_id ?? ""}>
          <option value="">None</option>
          {characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select name="availability" label="Availability" value={availability} onChange={(e) => setAvailability(e.target.value)}>
          <option value="ready_stock">Ready Stock</option>
          <option value="pre_order">Pre-order</option>
        </Select>
        <Select name="status" label="Visibility" defaultValue={product?.status ?? "draft"} hint="Only published products appear on the website.">
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </Select>
      </div>
      {availability === "pre_order" && <Input name="preorder_note" label="Pre-order note" optional defaultValue={product?.preorder_note ?? ""} maxLength={200} hint="Shown on the product page, such as the expected arrival." />}
      <Textarea name="description" label="Description" optional defaultValue={product?.description} maxLength={4000} rows={6} />
      <Input name="slug" label="Web address" optional defaultValue={product?.slug} maxLength={80} hint="Made from the name if left empty." />
      <Checkbox name="is_featured" label="Feature on the homepage" defaultChecked={product?.is_featured} />
    </ActionForm>
  );
}
