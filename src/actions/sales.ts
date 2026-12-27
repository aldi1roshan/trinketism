"use server";

import { refresh, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { type ActionResult, businessMessage, dbFailure, f, invalid } from "@/lib/action-result";
import { requireOwner, requireUser } from "@/lib/auth";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/server";

const saleSchema = z.object({
  idempotencyKey: z.uuid(),
  eventId: z.uuid(),
  method: z.enum(["cash", "qris"]),
  items: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(1000) })).min(1).max(200),
  expectedTotal: z.number().int().min(0),
  cashReceived: z.number().int().min(0).max(100_000_000_000).nullable(),
  qrisVerified: z.boolean(),
  qrisReference: z.string().trim().max(80),
});
export type SaleInput = z.infer<typeof saleSchema>;
export type SaleResult =
  | { ok: true; id: string; code: string; total: number; change: number | null }
  /** uncertain: we cannot tell whether the sale was saved, so it must be retried with the same key. */
  | { ok: false; message: string; uncertain: boolean };

export async function createSale(input: SaleInput): Promise<SaleResult> {
  await requireUser();
  const parsed = saleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "The cart isn't valid. Refresh and try again.", uncertain: false };
  const v = parsed.data;
  const { data, error } = await (await createClient())
    .rpc("create_sale", {
      p_idempotency_key: v.idempotencyKey,
      p_event_id: v.eventId,
      p_payment_method: v.method,
      p_items: v.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
      p_expected_total: v.expectedTotal,
      p_cash_received: v.method === "cash" ? (v.cashReceived ?? undefined) : undefined,
      p_qris_verified: v.method === "qris" && v.qrisVerified,
      p_qris_reference: v.qrisReference || undefined,
    })
    .single();
  if (error) {
    const message = businessMessage(error);
    if (message) return { ok: false, message, uncertain: false };
    console.error("create_sale failed", error.code, error.message);
    return { ok: false, message: "The server didn't confirm this sale.", uncertain: true };
  }
  // Marks the public catalog stale without re-rendering the register.
  revalidateTag(CATALOG_TAG, "max");
  return { ok: true, id: data.transaction_id, code: data.transaction_code, total: data.transaction_total, change: data.change_amount };
}

export async function cancelSale(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ id: f.id, reason: f.text(300, 3) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await (await createClient()).rpc("cancel_sale", { p_transaction_id: parsed.data.id, p_reason: parsed.data.reason });
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function refundSale(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z.object({ id: f.id, reason: f.text(300, 3), idempotency_key: z.uuid() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const items = [...form.entries()]
    .filter(([key, value]) => key.startsWith("qty:") && Number(value) > 0)
    .map(([key, value]) => ({ item_id: key.slice(4), quantity: Number(value), restock: form.get(`restock:${key.slice(4)}`) === "on" }));
  if (items.length === 0) return { ok: false, message: "Choose at least one item to refund." };
  const valid = z.array(z.object({ item_id: z.uuid(), quantity: z.number().int().min(1), restock: z.boolean() })).safeParse(items);
  if (!valid.success) return dbFailure({ message: "INVALID_INPUT" });
  const { error } = await (await createClient()).rpc("refund_sale", {
    p_transaction_id: parsed.data.id, p_items: valid.data, p_reason: parsed.data.reason, p_idempotency_key: parsed.data.idempotency_key,
  });
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function markNotificationsRead() {
  await requireUser();
  await (await createClient()).rpc("mark_all_notifications_read");
  refresh();
}
