# Trinketism

Public catalog, point of sale and back office for Trinketism, in one Next.js app backed by Supabase.

| Area | Path | Who |
| --- | --- | --- |
| Catalog website | `/`, `/catalog`, `/products/[slug]`, `/characters` | Everyone |
| Register, own sales, stock levels, events | `/dashboard` | Staff and owners |
| Costs, profit, refunds, products, users, settings | `/dashboard` | Owners |

## Run it locally

Needs Node 22 and Docker.

```bash
npm install
npm run db:start      # local Supabase; prints the URL and keys
cp .env.example .env.local   # fill in from the output above
npm run db:reset      # migrations plus clearly labelled demo data
node --env-file=.env.local scripts/create-owner.mjs you@example.com "Your Name"
npm run dev
```

Checks: `npm run typecheck`, `npm run lint`, `npm run test:db` (business rules, against the local database only). After changing a migration, run `npm run db:types`.

## Go live

1. Create a Supabase project, then `npx supabase link --project-ref <ref>` and `npx supabase db push`. Demo data is not included. Don't use `supabase config push`: `config.jsonc` holds local addresses.
2. In Supabase, under Authentication, turn off public sign-ups and set the minimum password length to 8. (New accounts have no access either way.)
3. Put the hosted values in a separate `.env.hosted.local` (git-ignored; same names as `.env.example`). Next.js does not load this file by itself, so local work stays off the live database.
4. Create the first owner: `node --env-file=.env.hosted.local scripts/create-owner.mjs you@example.com "Your Name"`. Or add a user in the Supabase dashboard and run `select private.bootstrap_owner('you@example.com');` in the SQL editor.
5. Run `node --env-file=.env.hosted.local scripts/check-setup.mjs`. It only reads, and says what is still missing.
6. Import the GitHub repository in Vercel and add the same variables, with `NEXT_PUBLIC_SITE_URL` set to the public address.
7. Sign in at `/login`. Under Settings, add the WhatsApp number, Instagram username and QRIS image.
8. The site tells search engines not to list it. At the official launch, set `ALLOW_INDEXING=true` in Vercel and redeploy.

## How the important parts work

- **Photos** live in the public `catalog` bucket in Supabase Storage: `products/<product id>/` and `characters/<character id>/`. Only owners can upload, replace, order, move or delete them, from Products and from Characters and types. No photo means the site says "Photo coming soon". A character without its own photo shows the newest photographed product filed under it.
- **Example photos** in `public/photos/characters/` came from Wikimedia Commons under licenses that allow commercial use. Each one's photographer, license and source are in `character_images` and on `/credits`. The licenses cover the photographs, not the characters, so replace them with your own photos before launch. Replacing one in the dashboard also clears its credit.
- **Demo records** have a SKU starting with `DEMO-`. The site labels them "Demo item", hides their availability and offers no WhatsApp order for them.

- **Sales are one database function.** `create_sale` checks the event is active, takes prices from the database, locks stock, snapshots HPP and deducts stock in a single transaction. No role can write to sales or stock tables directly.
- **Retries are safe.** The register saves a key before sending each sale. If the connection drops, it retries with the same key and the database returns the original sale.
- **QRIS is checked by a person.** The cashier confirms the payment in GoPay Business, and their name and the time are stored. Nothing is verified automatically.
- **HPP is a weighted average.** It changes only when stock comes in. Cancelled and restocked units return at the cost they were sold at.
- **Profit = revenue - COGS - event expenses.** Every report reads one ledger view (`private.sales_ledger`). Refunds count on the day they were made. Units refunded but not restocked stay in COGS.
- **Staff never receive cost data.** Costs are withheld by the database, not hidden by the interface.
- **Public pages are cached** and refreshed when an owner edits the catalog or a sale changes stock.

`supabase/migrations` holds the schema and access rules, `src/lib/data` the reads, `src/actions` the validated writes.
