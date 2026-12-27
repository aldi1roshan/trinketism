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

1. Create a Supabase project, then `npx supabase link --project-ref <ref>` and `npx supabase db push`. Demo data is not included.
2. In Supabase, under Authentication, turn off public sign-ups. (New accounts have no access either way.)
3. Import the GitHub repository in Vercel and add the variables from `.env.example`.
4. Create the first owner: run `scripts/create-owner.mjs` with the production variables. Or add a user in the Supabase dashboard and run `select private.bootstrap_owner('you@example.com');` in the SQL editor.
5. Sign in at `/login`. Under Settings, add the WhatsApp number, Instagram username and QRIS image.

## How the important parts work

- **Sales are one database function.** `create_sale` checks the event is active, takes prices from the database, locks stock, snapshots HPP and deducts stock in a single transaction. No role can write to sales or stock tables directly.
- **Retries are safe.** The register saves a key before sending each sale. If the connection drops, it retries with the same key and the database returns the original sale.
- **QRIS is checked by a person.** The cashier confirms the payment in GoPay Business, and their name and the time are stored. Nothing is verified automatically.
- **HPP is a weighted average.** It changes only when stock comes in. Cancelled and restocked units return at the cost they were sold at.
- **Profit = revenue - COGS - event expenses.** Every report reads one ledger view (`private.sales_ledger`). Refunds count on the day they were made. Units refunded but not restocked stay in COGS.
- **Staff never receive cost data.** Costs are withheld by the database, not hidden by the interface.
- **Public pages are cached** and refreshed when an owner edits the catalog or a sale changes stock.

`supabase/migrations` holds the schema and access rules, `src/lib/data` the reads, `src/actions` the validated writes.
