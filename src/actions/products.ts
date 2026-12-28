"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type ActionResult, dbFailure, f, invalid } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { slugify } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const productSchema = z.object({
  id: f.optionalId,
  name: f.text(140, 2),
  sku: f.text(40),
  slug: z.string().trim().max(80).nullish(),
  description: z.string().trim().max(4000, "Keep this under 4000 characters").default(""),
  price: f.rupiah(),
  character_id: f.optionalId,
  category_id: f.id,
  availability: z.enum(["ready_stock", "pre_order"]),
  preorder_note: f.optionalText(200),
  status: z.enum(["draft", "published", "archived"]),
  is_featured: f.checkbox,
});

/** Photos that ship with the website ("/photos/...") are not in Storage. */
async function removeFile(db: Awaited<ReturnType<typeof createClient>>, path: string) {
  if (!path.startsWith("/")) await db.storage.from("catalog").remove([path]);
}

const duplicate = { "23505": "Another product already uses that SKU or web address." };

export async function saveProduct(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = productSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { id, slug: rawSlug, ...values } = parsed.data;
  const slug = slugify(rawSlug || values.name);
  if (!slug) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { slug: "Use letters or numbers" } };
  const row = { ...values, slug };
  const db = await createClient();

  if (id) {
    const { error, data } = await db.from("products").update(row).eq("id", id).select("id");
    if (error) return dbFailure(error, duplicate);
    if (data.length === 0) return dbFailure({ message: "PRODUCT_NOT_FOUND" });
    updateTag(CATALOG_TAG);
    return { ok: true, message: "Product saved." };
  }
  const { data, error } = await db.from("products").insert(row).select("id").single();
  if (error) return dbFailure(error, duplicate);
  updateTag(CATALOG_TAG);
  redirect(`/dashboard/products/${data.id}?created=1`);
}

export async function deleteProduct(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return invalid(id.error);
  const db = await createClient();
  const { data: images } = await db.from("product_images").select("path").eq("product_id", id.data);
  const { error } = await db.from("products").delete().eq("id", id.data);
  if (error) return dbFailure(error, { "23503": "This product has stock or sales history, so it can't be deleted. Archive it instead." });
  if (images?.length) await db.storage.from("catalog").remove(images.map((i) => i.path));
  updateTag(CATALOG_TAG);
  redirect("/dashboard/products");
}

const imagePath = z.string().regex(/^(products|characters)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|webp|png)$/);

export async function addProductImage(productId: string, path: string): Promise<ActionResult> {
  await requireOwner();
  const input = z.object({ productId: z.uuid(), path: imagePath }).safeParse({ productId, path });
  if (!input.success) return invalid(input.error);
  const db = await createClient();
  const { data: last } = await db.from("product_images").select("sort_order").eq("product_id", productId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await db.from("product_images").insert({ product_id: productId, path, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function removeProductImage(imageId: string): Promise<ActionResult> {
  await requireOwner();
  if (!z.uuid().safeParse(imageId).success) return dbFailure({ message: "INVALID_INPUT" });
  const db = await createClient();
  const { data, error } = await db.from("product_images").delete().eq("id", imageId).select("path").maybeSingle();
  if (error) return dbFailure(error);
  if (data) await db.storage.from("catalog").remove([data.path]);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function makeCoverImage(productId: string, imageId: string): Promise<ActionResult> {
  await requireOwner();
  if (!z.uuid().safeParse(imageId).success || !z.uuid().safeParse(productId).success) return dbFailure({ message: "INVALID_INPUT" });
  const db = await createClient();
  const { data: first } = await db.from("product_images").select("sort_order").eq("product_id", productId).order("sort_order").limit(1).maybeSingle();
  const { error } = await db.from("product_images").update({ sort_order: (first?.sort_order ?? 0) - 1 }).eq("id", imageId).eq("product_id", productId);
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

/** Swaps the file behind a photo, keeping its place (and cover status). */
export async function replaceProductImage(imageId: string, path: string): Promise<ActionResult> {
  await requireOwner();
  const input = z.object({ imageId: z.uuid(), path: imagePath }).safeParse({ imageId, path });
  if (!input.success) return invalid(input.error);
  const db = await createClient();
  const { data: before } = await db.from("product_images").select("path").eq("id", imageId).maybeSingle();
  if (!before) return dbFailure({ message: "RECORD_NOT_FOUND" });
  const { error } = await db.from("product_images").update({ path }).eq("id", imageId);
  if (error) return dbFailure(error);
  await db.storage.from("catalog").remove([before.path]);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function moveProductImage(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z.object({ image_id: f.id, product_id: f.id }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { image_id, product_id } = parsed.data;
  const db = await createClient();
  const { data: last } = await db.from("product_images").select("sort_order").eq("product_id", product_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await db.from("product_images").update({ product_id, sort_order: (last?.sort_order ?? 0) + 1 }).eq("id", image_id).select("id");
  if (error) return dbFailure(error, { "23503": "That product no longer exists. Reload the page." });
  if (data.length === 0) return dbFailure({ message: "RECORD_NOT_FOUND" });
  updateTag(CATALOG_TAG);
  return { ok: true };
}

/** Copies a product photo to its character, so later changes to one never break the other. */
export async function copyImageToCharacter(imageId: string): Promise<ActionResult> {
  await requireOwner();
  if (!z.uuid().safeParse(imageId).success) return dbFailure({ message: "INVALID_INPUT" });
  const db = await createClient();
  const { data: image } = await db.from("product_images").select("path, product:products!inner(character_id)").eq("id", imageId).maybeSingle();
  if (!image) return dbFailure({ message: "RECORD_NOT_FOUND" });
  const characterId = image.product.character_id;
  if (!characterId) return { ok: false, message: "Choose a character for this product first." };
  const path = `characters/${characterId}/${crypto.randomUUID()}.${image.path.split(".").pop()}`;
  const { error } = await db.storage.from("catalog").copy(image.path, path);
  if (error) return { ok: false, message: "The photo couldn't be copied. Try again." };
  const { data: first } = await db.from("character_images").select("sort_order").eq("character_id", characterId).order("sort_order").limit(1).maybeSingle();
  const { error: failed } = await db.from("character_images").insert({ character_id: characterId, path, sort_order: (first?.sort_order ?? 1) - 1 });
  if (failed) return dbFailure(failed);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

// Characters and categories --------------------------------------------------
const groupSchema = z.object({ kind: z.enum(["characters", "categories"]), id: f.optionalId, name: f.text(80) });

export async function saveGroup(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = groupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { kind, id, name } = parsed.data;
  const slug = slugify(name);
  if (!slug) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { name: "Use letters or numbers" } };
  const db = await createClient();
  // Renaming keeps the slug, so existing links to the filtered catalog still work.
  const { data, error } = id
    ? await db.from(kind).update({ name }).eq("id", id).select("id")
    : await db.from(kind).insert({ name, slug, sort_order: 1000 }).select("id");
  if (error) return dbFailure(error, { "23505": "That name is already in use." });
  if (data.length === 0) return dbFailure({ message: "RECORD_NOT_FOUND" });
  updateTag(CATALOG_TAG);
  return { ok: true, message: "Saved." };
}

export async function deleteGroup(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z.object({ kind: z.enum(["characters", "categories"]), id: f.id }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const db = await createClient();
  const { error } = await db.from(parsed.data.kind).delete().eq("id", parsed.data.id);
  if (error) return dbFailure(error, { "23503": "Products still use this. Move them first." });
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function addCharacterImage(characterId: string, path: string): Promise<ActionResult> {
  await requireOwner();
  const input = z.object({ characterId: z.uuid(), path: imagePath }).safeParse({ characterId, path });
  if (!input.success) return invalid(input.error);
  const db = await createClient();
  const { data: last } = await db.from("character_images").select("sort_order").eq("character_id", characterId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await db.from("character_images").insert({ character_id: characterId, path, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

/** The new photo is the shop's own, so any description and credit of the old one goes with it. */
export async function replaceCharacterImage(imageId: string, path: string): Promise<ActionResult> {
  await requireOwner();
  const input = z.object({ imageId: z.uuid(), path: imagePath }).safeParse({ imageId, path });
  if (!input.success) return invalid(input.error);
  const db = await createClient();
  const { data: before } = await db.from("character_images").select("path").eq("id", imageId).maybeSingle();
  if (!before) return dbFailure({ message: "RECORD_NOT_FOUND" });
  const { error } = await db.from("character_images")
    .update({ path, alt: "", credit_author: null, credit_license: null, credit_license_url: null, credit_source_url: null })
    .eq("id", imageId);
  if (error) return dbFailure(error);
  await removeFile(db, before.path);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function removeCharacterImage(imageId: string): Promise<ActionResult> {
  await requireOwner();
  if (!z.uuid().safeParse(imageId).success) return dbFailure({ message: "INVALID_INPUT" });
  const db = await createClient();
  const { data, error } = await db.from("character_images").delete().eq("id", imageId).select("path").maybeSingle();
  if (error) return dbFailure(error);
  if (data) await removeFile(db, data.path);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

/** Swaps a photo with the one before it. Renumbers, because older rows can share a position. */
export async function moveImageEarlier(kind: "product" | "character", imageId: string): Promise<ActionResult> {
  await requireOwner();
  if (!z.uuid().safeParse(imageId).success) return dbFailure({ message: "INVALID_INPUT" });
  const db = await createClient();
  let ids: string[] = [];
  if (kind === "product") {
    const { data: image } = await db.from("product_images").select("product_id").eq("id", imageId).maybeSingle();
    if (image) ids = (await db.from("product_images").select("id").eq("product_id", image.product_id).order("sort_order").order("id").throwOnError()).data.map((i) => i.id);
  } else {
    const { data: image } = await db.from("character_images").select("character_id").eq("id", imageId).maybeSingle();
    if (image) ids = (await db.from("character_images").select("id").eq("character_id", image.character_id).order("sort_order").order("id").throwOnError()).data.map((i) => i.id);
  }
  const at = ids.indexOf(imageId);
  if (at < 0) return dbFailure({ message: "RECORD_NOT_FOUND" });
  if (at > 0) [ids[at - 1], ids[at]] = [ids[at], ids[at - 1]];
  const table = kind === "product" ? "product_images" : "character_images";
  const results = await Promise.all(ids.map((id, i) => db.from(table).update({ sort_order: i + 1 }).eq("id", id)));
  const failed = results.find((r) => r.error);
  updateTag(CATALOG_TAG);
  return failed?.error ? dbFailure(failed.error) : { ok: true };
}

// Inventory ------------------------------------------------------------------
export async function receiveStock(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z
    .object({ product_id: f.id, quantity: f.quantity, unit_cost: f.rupiah(), note: z.string().trim().max(300).default(""), idempotency_key: z.uuid() })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { error } = await (await createClient()).rpc("receive_stock", {
    p_product_id: v.product_id, p_quantity: v.quantity, p_unit_cost: v.unit_cost, p_note: v.note, p_idempotency_key: v.idempotency_key,
  });
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function adjustStock(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z
    .object({ product_id: f.id, direction: z.enum(["remove", "add"]), quantity: f.quantity, reason: f.text(60), note: z.string().trim().max(200).default(""), idempotency_key: z.uuid() })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { error } = await (await createClient()).rpc("adjust_stock", {
    p_product_id: v.product_id,
    p_quantity: v.direction === "remove" ? -v.quantity : v.quantity,
    p_note: v.note ? `${v.reason}: ${v.note}` : v.reason,
    p_idempotency_key: v.idempotency_key,
  });
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function setThreshold(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z.object({ product_id: f.id, threshold: z.coerce.number().int().min(0, "Must be 0 or more").max(10_000) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await (await createClient()).from("product_stock").update({ low_stock_threshold: parsed.data.threshold }).eq("product_id", parsed.data.product_id);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true };
}
