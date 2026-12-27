"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { type ActionResult, invalid } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const credentials = z.object({
  email: z.email("Enter your email address"),
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

export async function signIn(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  if (!isSupabaseConfigured) return { ok: false, message: "Supabase isn't configured yet, so sign-in is unavailable." };
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.status === 429) return { ok: false, message: "Too many attempts. Wait a minute and try again." };
    if (error.code === "invalid_credentials") return { ok: false, message: "That email and password don't match." };
    console.error("Sign-in failed", error.code, error.message);
    return { ok: false, message: "Sign-in isn't working right now. Please try again shortly." };
  }
  const { data: profile } = await supabase.from("profiles").select("is_active").eq("id", data.user.id).maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, message: "This account doesn't have access yet. Ask an owner to activate it." };
  }
  const { next } = parsed.data;
  redirect(next && /^\/dashboard(\/[\w/-]*)?$/.test(next) ? next : "/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

const passwordChange = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don't match" });

export async function changePassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = passwordChange.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (wrong) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { current: "That isn't your current password" } };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: error.code === "same_password" ? "Choose a password you haven't used here." : "Couldn't change the password. Please try again." };
  return { ok: true, message: "Password changed." };
}
