import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

export const isAdminConfigured = Boolean(process.env.SUPABASE_SECRET_KEY);

/**
 * Bypasses RLS. Only for creating accounts and resetting passwords, which need
 * the Auth admin API. Callers must verify the user is an owner first.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient(supabaseEnv().url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
