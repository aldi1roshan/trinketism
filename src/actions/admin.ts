"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { type ActionResult, dbFailure, f, invalid } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const password = z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters");
const role = z.enum(["owner", "staff"]);
const noAdminKey: ActionResult = { ok: false, message: "Set SUPABASE_SECRET_KEY on the server to manage accounts." };

export async function createUser(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  if (!isAdminConfigured) return noAdminKey;
  const parsed = z.object({ full_name: f.text(120), email: z.email("Enter a valid email address"), password, role }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email: v.email, password: v.password, email_confirm: true, user_metadata: { full_name: v.full_name },
  });
  if (error) {
    if (error.code === "email_exists") return { ok: false, message: "Check the highlighted fields.", fieldErrors: { email: "Someone already uses this email" } };
    console.error("createUser failed", error.code, error.message);
    return { ok: false, message: "The account couldn't be created. Please try again." };
  }
  // Access is granted as the signed-in owner, so the database re-checks their role.
  const { error: accessError } = await (await createClient()).rpc("set_user_access", {
    p_user_id: data.user.id, p_full_name: v.full_name, p_role: v.role, p_is_active: true,
  });
  refresh();
  if (accessError) return { ok: false, message: "The account exists but isn't active yet. Activate it from the list." };
  return { ok: true };
}

export async function updateUserAccess(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z.object({ id: f.id, full_name: f.text(120), role, is_active: f.checkbox }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { error } = await (await createClient()).rpc("set_user_access", {
    p_user_id: v.id, p_full_name: v.full_name, p_role: v.role, p_is_active: v.is_active,
  });
  if (error) return dbFailure(error);
  refresh();
  return { ok: true };
}

export async function resetPassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  if (!isAdminConfigured) return noAdminKey;
  const parsed = z.object({ id: f.id, password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await createAdminClient().auth.admin.updateUserById(parsed.data.id, { password: parsed.data.password });
  if (error) {
    console.error("resetPassword failed", error.code, error.message);
    return { ok: false, message: "The password couldn't be changed. Please try again." };
  }
  return { ok: true };
}

const contactSchema = z.object({
  whatsapp_number: z.string().transform((v, ctx) => {
    let digits = v.replace(/\D/g, "");
    if (!digits) return null;
    if (digits.startsWith("0")) digits = `62${digits.slice(1)}`; // local Indonesian format
    if (!/^[1-9]\d{7,14}$/.test(digits)) {
      ctx.addIssue({ code: "custom", message: "Enter a full phone number, such as 0812 3456 7890" });
      return z.NEVER;
    }
    return digits;
  }),
  whatsapp_template: f.text(500),
  instagram_handle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, "") || null)
    .refine((v) => v === null || /^[A-Za-z0-9._]{1,30}$/.test(v), "That doesn't look like an Instagram username"),
});

export async function saveContactSettings(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = contactSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await (await createClient()).from("business_settings").update(parsed.data).eq("id", true);
  if (error) return dbFailure(error);
  updateTag(CATALOG_TAG);
  return { ok: true, message: "Contact settings saved." };
}

export async function savePosSettings(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireOwner();
  const parsed = z
    .object({ qris_merchant_name: f.optionalText(80), receipt_footer: z.string().trim().max(200).default(""), staff_can_cancel_own: f.checkbox })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await (await createClient()).from("business_settings").update(parsed.data).eq("id", true);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, message: "Point of sale settings saved." };
}

export async function setQrisImage(path: string | null): Promise<ActionResult> {
  await requireOwner();
  const valid = z.string().regex(/^qris\/[0-9a-f-]{36}\.(jpg|webp|png)$/).nullable().safeParse(path);
  if (!valid.success) return dbFailure({ message: "INVALID_INPUT" });
  const db = await createClient();
  const { data: before } = await db.from("business_settings").select("qris_image_path").single();
  const { error } = await db.from("business_settings").update({ qris_image_path: valid.data }).eq("id", true);
  if (error) return dbFailure(error);
  if (before?.qris_image_path) await db.storage.from("business").remove([before.qris_image_path]);
  refresh();
  return { ok: true };
}
