// Creates the first owner account. Refuses to run once an active owner exists.
// Usage: node --env-file=.env.local scripts/create-owner.mjs owner@example.com "Full Name"
// The password is read from the OWNER_PASSWORD variable, or generated and printed once.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [email, fullName = ""] = process.argv.slice(2);
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
if (!email || !url || !secret) {
  console.error('Usage: node --env-file=.env.local scripts/create-owner.mjs <email> "<full name>"');
  process.exit(1);
}
const db = createClient(url, secret, { auth: { persistSession: false } });
const { data: owners, error: readError } = await db.from("profiles").select("id").eq("role", "owner").eq("is_active", true).limit(1);
if (readError) throw new Error(`Could not read profiles. Have the migrations been applied? ${readError.message}`);
if (owners.length) {
  console.error("An active owner already exists. Add more users from the dashboard.");
  process.exit(1);
}
const password = process.env.OWNER_PASSWORD ?? randomBytes(12).toString("base64url");
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
if (error) throw error;
const { error: grantError } = await db.from("profiles").update({ role: "owner", is_active: true }).eq("id", data.user.id);
if (grantError) throw grantError;
console.log(`Owner created: ${email}`);
if (!process.env.OWNER_PASSWORD) console.log(`Temporary password (change it under My account): ${password}`);
