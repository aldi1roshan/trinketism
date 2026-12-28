"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type ActionResult, dbFailure, f, invalid } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/server";

const eventSchema = z
  .object({
    id: f.optionalId,
    name: f.text(120, 2),
    location: f.text(200, 2),
    booth: f.optionalText(60),
    starts_on: f.date,
    ends_on: f.date,
    is_public: f.checkbox,
    notes: z.string().trim().max(2000).default(""),
  })
  .refine((e) => e.ends_on >= e.starts_on, { path: ["ends_on"], message: "The end date can't be before the start date" });

export async function saveEvent(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = eventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...row } = parsed.data;
  const db = await createClient();
  if (id) {
    const { data, error } = await db.from("events").update(row).eq("id", id).select("id");
    if (error) return dbFailure(error);
    if (data.length === 0) return dbFailure({ message: "EVENT_NOT_FOUND" });
    updateTag(CATALOG_TAG);
    return { ok: true, message: "Event saved." };
  }
  const { data, error } = await db.from("events").insert(row).select("id").single();
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  redirect(`/dashboard/events/${data.id}`);
}

export async function setEventStatus(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z.object({ id: f.id, status: z.enum(["planned", "active", "completed", "cancelled"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { data, error } = await (await createClient()).from("events").update({ status: parsed.data.status }).eq("id", parsed.data.id).select("id");
  if (error) return dbFailure(error);
  if (data.length === 0) return dbFailure({ message: "EVENT_NOT_FOUND" });
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function deleteEvent(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return invalid(id.error);
  const { error } = await (await createClient()).from("events").delete().eq("id", id.data);
  if (error) return dbFailure(error, { "23503": "This event has sales or expenses, so it can't be deleted." });
  updateTag(CATALOG_TAG);
  redirect("/dashboard/events");
}

const expenseSchema = z.object({
  id: f.optionalId,
  event_id: f.id,
  category: z.enum(["booth_rent", "transport", "staffing", "meals", "packaging", "marketing", "other"]),
  description: z.string().trim().max(200).default(""),
  amount: f.rupiah(10_000_000_000).refine((v) => v > 0, "Must be more than zero"),
  spent_on: f.date,
  idempotency_key: z.uuid(),
});

export async function saveExpense(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = expenseSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { id, event_id, idempotency_key, ...row } = parsed.data;
  const db = await createClient();
  if (!id) {
    const { error } = await db.from("event_expenses").insert({ ...row, id: idempotency_key, event_id });
    // 23505: an earlier attempt was saved but its reply was lost. Apply what the form says now.
    if (error && error.code !== "23505") return dbFailure(error);
    if (!error) {
      refresh();
      return { ok: true };
    }
  }
  const { data, error } = await db.from("event_expenses").update(row).eq("id", id ?? idempotency_key).eq("event_id", event_id).select("id");
  if (error) return dbFailure(error);
  if (data.length === 0) return dbFailure({ message: "RECORD_NOT_FOUND" });
  refresh();
  return { ok: true };
}

export async function deleteExpense(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return invalid(id.error);
  const { error } = await (await createClient()).from("event_expenses").delete().eq("id", id.data);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true };
}
