/** Public Supabase configuration. Safe for the browser: access is enforced by RLS. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && publishableKey);

export function supabaseEnv() {
  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).",
    );
  }
  return { url, publishableKey };
}

/** Paths starting with "/" ship with the website (public/); the rest live in Supabase Storage. */
export function catalogImageUrl(path: string) {
  return path.startsWith("/") ? path : `${url}/storage/v1/object/public/catalog/${path}`;
}
