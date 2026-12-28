// Read-only check that a Supabase project is ready for Trinketism.
// Usage: node --env-file=.env.local scripts/check-setup.mjs
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SECRET_KEY: secret, NEXT_PUBLIC_SITE_URL: site } = process.env;
let failed = 0;
function report(ok, label, fix) {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FIX "} ${label}${ok ? "" : `\n     ${fix}`}`);
}
report(url && key, "Supabase address and publishable key are set", "Copy them from Supabase > Project Settings > API into NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
report(secret, "Secret key is set", "Set SUPABASE_SECRET_KEY (server only). Without it, owners can't create staff accounts.");
if (!url || !key || !secret) process.exit(1);
report(![url, key, site].includes(secret), "Secret key is not in a public variable", "Never put the secret key in a NEXT_PUBLIC_ variable. Rotate it now.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const anon = createClient(url, key, options);
const admin = createClient(url, secret, options);

const settings = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
report(settings, "Supabase answers with these keys", "Check the address and publishable key, and that the project isn't paused.");
if (!settings) process.exit(1);
report(settings.disable_signup, "Public sign-up is off", "Supabase > Authentication > Sign In / Providers: turn off \"Allow new users to sign up\".");

// request_hash arrived in the newest migration, so reading it proves they have all been applied.
const { error: schemaError } = await admin.from("refunds").select("request_hash").limit(1);
report(!schemaError, "Database migrations are applied", `Run: npx supabase db push. (${schemaError?.message})`);
if (schemaError) process.exit(1);

const { count: categories } = await anon.from("categories").select("id", { count: "exact", head: true });
report(categories > 0, "Visitors can read the catalog", "Add at least one product type under Products > Characters and types.");
const open = [];
for (const table of ["profiles", "product_stock", "product_costs", "transactions", "event_expenses"]) {
  if (!(await anon.from(table).select("*").limit(1)).error) open.push(table);
}
report(open.length === 0, "Visitors can't read private tables", `Exposed: ${open.join(", ")}. Run: npx supabase db push.`);

const { data: buckets } = await admin.storage.listBuckets();
const isPublic = (id) => buckets?.find((b) => b.id === id)?.public;
report(isPublic("catalog") === true && isPublic("business") === false, "Photo storage is public and QRIS storage is private", "Buckets \"catalog\" (public) and \"business\" (private) must exist. Run: npx supabase db push.");

const { count: owners } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "owner").eq("is_active", true);
report(owners > 0, "An owner account exists", 'Run: node --env-file=.env.local scripts/create-owner.mjs you@example.com "Your Name"');
const { count: demo } = await admin.from("products").select("id", { count: "exact", head: true }).like("sku", "DEMO-%");
const isLocal = /127\.0\.0\.1|localhost/.test(url);
report(!demo || isLocal, "No demo products", "Archive or delete the products whose SKU starts with DEMO-.");
report(isLocal || /^https:\/\//.test(site ?? ""), "Public site address is set", "Set NEXT_PUBLIC_SITE_URL to the https address of the website; WhatsApp links use it.");

console.log(failed ? `\n${failed} thing${failed > 1 ? "s" : ""} to fix.` : "\nEverything is ready.");
process.exit(failed ? 1 : 0);
