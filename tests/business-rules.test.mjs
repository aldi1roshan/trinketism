// Integration tests for the rules that protect money and stock.
// Runs against the LOCAL Supabase stack only: `npm run db:start && npm run test:db`.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { parseRupiah } from "../src/lib/format.ts";

const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
);
const url = status.API_URL;
assert.match(url, /127\.0\.0\.1|localhost/, "Refusing to run against a non-local database");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, status.SECRET_KEY, opts);
const anon = createClient(url, status.PUBLISHABLE_KEY, opts);
const run = randomUUID().slice(0, 8);
const password = randomUUID();

async function must(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(`${error.code}: ${error.message}`);
  return data;
}
async function fails(promise, pattern) {
  const { error } = await promise;
  assert.ok(error, "expected the call to be rejected");
  assert.match(`${error.code} ${error.message}`, pattern);
}
async function login(name, access) {
  const email = `${name}-${run}@test.local`;
  const { user } = await must(
    admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, role: "owner" } }),
  );
  const client = createClient(url, status.PUBLISHABLE_KEY, opts);
  if (access) await must(admin.from("profiles").update(access).eq("id", user.id));
  await must(client.auth.signInWithPassword({ email, password }));
  return { client, id: user.id };
}

let owner, staff, otherStaff, inactive, eventId, categoryId;
let n = 0;
async function product({ price = 100_000, stock = 0, cost = 40_000 } = {}) {
  n += 1;
  const row = await must(
    owner.client.from("products").insert({ sku: `T-${run}-${n}`, name: `Test ${run} ${n}`, slug: `test-${run}-${n}`, price, category_id: categoryId, status: "published" }).select("id").single(),
  );
  if (stock) await receive(row.id, stock, cost);
  return row.id;
}
const receive = (id, qty, cost, key = randomUUID()) =>
  must(owner.client.rpc("receive_stock", { p_product_id: id, p_quantity: qty, p_unit_cost: cost, p_note: "", p_idempotency_key: key }));
const stockOf = async (id) => (await must(owner.client.from("product_stock").select("on_hand").eq("product_id", id).single())).on_hand;
const costOf = async (id) => Number((await must(owner.client.from("product_costs").select("avg_cost").eq("product_id", id).single())).avg_cost);
const sell = (who, items, total, extra = {}) =>
  who.client.rpc("create_sale", {
    p_idempotency_key: randomUUID(), p_event_id: eventId, p_payment_method: "cash",
    p_items: items.map(([product_id, quantity]) => ({ product_id, quantity })),
    p_expected_total: total, p_cash_received: total, ...extra,
  }).single();
const summary = (event = eventId) => must(owner.client.rpc("report_summary", { p_from: null, p_to: null, p_event_id: event }).single());
async function newEvent(state = "active") {
  return (await must(owner.client.from("events").insert({ name: `Bazaar ${run}`, location: "Test hall", starts_on: "2026-12-27", ends_on: "2026-12-28", status: state }).select("id").single())).id;
}

before(async () => {
  owner = await login("owner", { role: "owner", is_active: true });
  staff = await login("staff", { role: "staff", is_active: true });
  otherStaff = await login("other", { role: "staff", is_active: true });
  inactive = await login("inactive", null);
  categoryId = (await must(anon.from("categories").select("id").limit(1).single())).id;
  eventId = await newEvent();
});
after(async () => {
  // Sales are immutable by design, so accounts are only deactivated. Use `npm run db:reset` for a clean slate.
  await admin.from("profiles").update({ is_active: false }).in("id", [owner, staff, otherStaff, inactive].map((u) => u.id));
});

describe("inventory", () => {
  test("weighted average cost is recomputed on each receipt", async () => {
    const id = await product();
    await receive(id, 10, 40_000);
    await receive(id, 5, 55_000);
    assert.equal(await stockOf(id), 15);
    assert.equal(await costOf(id), 45_000);
  });
  test("retrying a receipt with the same key adds stock once, even in parallel", async () => {
    const id = await product();
    const key = randomUUID();
    await Promise.all([receive(id, 7, 1000, key), receive(id, 7, 1000, key), receive(id, 7, 1000, key)]);
    assert.equal(await stockOf(id), 7);
  });
  test("adjustments cannot push stock below zero and need a reason", async () => {
    const id = await product({ stock: 2 });
    const adjust = (q, note) => owner.client.rpc("adjust_stock", { p_product_id: id, p_quantity: q, p_note: note, p_idempotency_key: randomUUID() });
    await fails(adjust(-3, "damaged"), /INSUFFICIENT_STOCK/);
    await fails(adjust(-1, " "), /INVALID_INPUT/);
    await must(adjust(-1, "damaged"));
    assert.equal(await stockOf(id), 1);
  });
  test("the public in_stock flag follows stock", async () => {
    const id = await product({ stock: 1 });
    const flag = async () => (await must(anon.from("products").select("in_stock").eq("id", id).single())).in_stock;
    assert.equal(await flag(), true);
    await must(sell(staff, [[id, 1]], 100_000));
    assert.equal(await flag(), false);
  });
});

describe("sales", () => {
  test("records cashier, change and HPP snapshot, and deducts stock", async () => {
    const id = await product({ stock: 5, cost: 40_000 });
    const sale = await must(sell(staff, [[id, 2]], 200_000, { p_cash_received: 250_000 }));
    assert.equal(sale.change_amount, 50_000);
    const tx = await must(owner.client.from("transactions").select("cashier_id, cashier_name, event_id").eq("id", sale.transaction_id).single());
    assert.deepEqual(tx, { cashier_id: staff.id, cashier_name: "staff", event_id: eventId });
    await receive(id, 3, 90_000); // later cost changes must not touch history
    const [cost] = await must(owner.client.rpc("get_sale_costs", { p_transaction_id: sale.transaction_id }));
    assert.equal(Number(cost.unit_cost), 40_000);
    assert.equal(await stockOf(id), 6);
  });
  test("20 cashiers racing for 5 units sell exactly 5", async () => {
    const id = await product({ stock: 5 });
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => sell(i % 2 ? staff : otherStaff, [[id, 1]], 100_000)));
    assert.equal(results.filter((r) => !r.error).length, 5);
    for (const r of results) if (r.error) assert.match(r.error.message, /INSUFFICIENT_STOCK/);
    assert.equal(await stockOf(id), 0);
  });
  test("carts holding the same products in opposite order do not deadlock", async () => {
    const [a, b] = [await product({ stock: 40 }), await product({ stock: 40 })];
    await Promise.all(Array.from({ length: 20 }, (_, i) => must(sell(staff, i % 2 ? [[a, 1], [b, 1]] : [[b, 1], [a, 1]], 200_000))));
    assert.deepEqual([await stockOf(a), await stockOf(b)], [20, 20]);
  });
  test("10 parallel submissions with one key make one sale", async () => {
    const id = await product({ stock: 10 });
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 10 }, () => must(sell(staff, [[id, 1]], 100_000, { p_idempotency_key: key }))));
    assert.equal(new Set(results.map((r) => r.transaction_id)).size, 1);
    assert.equal(results.filter((r) => !r.replayed).length, 1);
    assert.equal(await stockOf(id), 9);
    await fails(sell(staff, [[id, 2]], 200_000, { p_idempotency_key: key }), /IDEMPOTENCY_CONFLICT/);
  });
  test("one unavailable line rolls back the whole sale", async () => {
    const [a, b] = [await product({ stock: 5 }), await product({ stock: 1 })];
    await fails(sell(staff, [[a, 1], [b, 2]], 300_000), /INSUFFICIENT_STOCK/);
    assert.deepEqual([await stockOf(a), await stockOf(b)], [5, 1]);
  });
  test("QRIS needs explicit cashier verification and records who did it", async () => {
    const id = await product({ stock: 2 });
    await fails(sell(staff, [[id, 1]], 100_000, { p_payment_method: "qris", p_cash_received: null }), /QRIS_NOT_VERIFIED/);
    const sale = await must(sell(staff, [[id, 1]], 100_000, { p_payment_method: "qris", p_cash_received: null, p_qris_verified: true }));
    const tx = await must(owner.client.from("transactions").select("qris_verified_by").eq("id", sale.transaction_id).single());
    assert.equal(tx.qris_verified_by, staff.id);
  });
  test("rejects stale prices, short cash, bad quantities and closed events", async () => {
    const id = await product({ stock: 5 });
    await fails(sell(staff, [[id, 1]], 1), /PRICE_CHANGED/);
    await fails(sell(staff, [[id, 1]], 100_000, { p_cash_received: 99_999 }), /INSUFFICIENT_CASH/);
    await fails(sell(staff, [[id, -1]], -100_000), /INVALID_INPUT/);
    for (const state of ["planned", "completed", "cancelled"])
      await fails(sell(staff, [[id, 1]], 100_000, { p_event_id: await newEvent(state) }), /EVENT_NOT_ACTIVE/);
    await fails(sell(staff, [[id, 1]], 100_000, { p_event_id: null }), /INVALID_INPUT/);
    assert.equal(await stockOf(id), 5);
  });
});

describe("cancellations, refunds and profit", () => {
  test("cancelling restores stock once and keeps the record", async () => {
    const id = await product({ stock: 3 });
    const { transaction_id } = await must(sell(staff, [[id, 2]], 200_000));
    const cancel = () => must(owner.client.rpc("cancel_sale", { p_transaction_id: transaction_id, p_reason: "wrong item" }));
    await Promise.all([cancel(), cancel(), cancel()]);
    assert.equal(await stockOf(id), 3);
    const tx = await must(owner.client.from("transactions").select("status, cancel_reason, cancelled_by").eq("id", transaction_id).single());
    assert.deepEqual(tx, { status: "cancelled", cancel_reason: "wrong item", cancelled_by: owner.id });
  });
  test("profit = revenue - COGS - expenses, through refunds and cancellations", async () => {
    const previous = eventId;
    eventId = await newEvent();
    try {
      const id = await product({ price: 100_000, stock: 10, cost: 40_000 });
      const sale = await must(sell(staff, [[id, 4]], 400_000));
      const void_ = await must(sell(staff, [[id, 1]], 100_000));
      await must(owner.client.rpc("cancel_sale", { p_transaction_id: void_.transaction_id, p_reason: "test" }));
      await must(owner.client.from("event_expenses").insert({ event_id: eventId, category: "booth_rent", amount: 50_000, spent_on: "2026-12-27" }));
      let s = await summary();
      assert.deepEqual([s.revenue, s.cogs, s.expenses, s.net_profit, s.transactions], [400_000, 160_000, 50_000, 190_000, 1]);

      const [item] = await must(owner.client.from("transaction_items").select("id").eq("transaction_id", sale.transaction_id));
      const refund = (quantity, restock, key = randomUUID()) =>
        owner.client.rpc("refund_sale", { p_transaction_id: sale.transaction_id, p_items: [{ item_id: item.id, quantity, restock }], p_reason: "defect", p_idempotency_key: key });
      const key = randomUUID();
      await Promise.all([must(refund(1, true, key)), must(refund(1, true, key))]);
      s = await summary();
      assert.deepEqual([s.revenue, s.cogs, s.net_profit], [300_000, 120_000, 130_000]);
      await must(refund(1, false)); // damaged: revenue reverses, cost does not
      s = await summary();
      assert.deepEqual([s.revenue, s.cogs, s.net_profit, s.refunds], [200_000, 120_000, 30_000, 200_000]);
      assert.equal(await stockOf(id), 7);
      await fails(refund(3, true), /REFUND_EXCEEDS_SOLD/);
      await fails(owner.client.rpc("cancel_sale", { p_transaction_id: sale.transaction_id, p_reason: "x" }), /ALREADY_REFUNDED/);
      const perEvent = (await must(owner.client.rpc("report_events"))).find((e) => e.event_id === eventId);
      assert.equal(perEvent.net_profit, s.net_profit);
    } finally {
      eventId = previous;
    }
  });
});

describe("access control", () => {
  test("anonymous visitors see published products and contact details only", async () => {
    const id = await product({ stock: 1 });
    await must(owner.client.from("products").update({ status: "draft" }).eq("id", id));
    assert.deepEqual(await must(anon.from("products").select("id").eq("id", id)), []);
    for (const t of ["profiles", "product_stock", "product_costs", "stock_movements", "transactions", "transaction_items", "event_expenses", "refunds", "notifications"])
      await fails(anon.from(t).select("*").limit(1), /42501/);
    await must(anon.from("business_settings").select("whatsapp_number").single());
    await fails(anon.from("business_settings").select("qris_image_path").single(), /42501/);
    await fails(anon.from("events").select("notes"), /42501/);
    await fails(anon.rpc("create_sale", { p_idempotency_key: randomUUID(), p_event_id: eventId, p_payment_method: "cash", p_items: [], p_expected_total: 0 }), /42501/);
  });
  test("a new account has no access and cannot promote itself", async () => {
    assert.deepEqual(await must(inactive.client.from("transactions").select("id")), []);
    assert.deepEqual(await must(inactive.client.from("product_stock").select("product_id")), []);
    const id = await product({ stock: 1 });
    await fails(sell(inactive, [[id, 1]], 100_000), /NOT_AUTHORIZED/);
    await fails(inactive.client.from("profiles").update({ role: "owner", is_active: true }).eq("id", inactive.id), /42501/);
    await fails(inactive.client.rpc("set_user_access", { p_user_id: inactive.id, p_full_name: "x", p_role: "owner", p_is_active: true }), /NOT_AUTHORIZED/);
  });
  test("staff cannot see costs, margins, reports or other cashiers' sales", async () => {
    const id = await product({ stock: 5 });
    const mine = await must(sell(staff, [[id, 1]], 100_000));
    assert.deepEqual(await must(otherStaff.client.from("transactions").select("id").eq("id", mine.transaction_id)), []);
    assert.deepEqual(await must(staff.client.from("product_costs").select("*")), []);
    assert.deepEqual(await must(staff.client.from("stock_movements").select("*")), []);
    assert.deepEqual(await must(staff.client.from("event_expenses").select("*")), []);
    await fails(staff.client.from("transaction_items").select("unit_cost"), /42501/);
    await fails(staff.client.rpc("get_sale_costs", { p_transaction_id: mine.transaction_id }), /NOT_AUTHORIZED/);
    await fails(staff.client.rpc("report_summary", { p_from: null, p_to: null }), /NOT_AUTHORIZED/);
    await fails(staff.client.rpc("receive_stock", { p_product_id: id, p_quantity: 1, p_unit_cost: 1, p_note: "", p_idempotency_key: randomUUID() }), /NOT_AUTHORIZED/);
    await fails(staff.client.from("products").insert({ sku: "x", name: "xx", slug: "xx", price: 1, category_id: categoryId }), /42501/);
    assert.deepEqual(await must(staff.client.from("products").update({ price: 1 }).eq("id", id).select("id")), []);
    await fails(staff.client.rpc("refund_sale", { p_transaction_id: mine.transaction_id, p_items: [{}], p_reason: "x", p_idempotency_key: randomUUID() }), /NOT_AUTHORIZED/);
  });
  test("staff cancel their own sale only when the owner has allowed it", async () => {
    const id = await product({ stock: 5 });
    const { transaction_id } = await must(sell(staff, [[id, 1]], 100_000));
    const cancel = (who) => who.client.rpc("cancel_sale", { p_transaction_id: transaction_id, p_reason: "typo" });
    await fails(cancel(staff), /NOT_AUTHORIZED/);
    await must(owner.client.from("business_settings").update({ staff_can_cancel_own: true }).eq("id", true));
    try {
      await fails(cancel(otherStaff), /NOT_AUTHORIZED/);
      await must(cancel(staff));
    } finally {
      await must(owner.client.from("business_settings").update({ staff_can_cancel_own: false }).eq("id", true));
    }
  });
  test("nobody, owners included, can edit sales or stock directly", async () => {
    for (const [t, patch] of [["transactions", { total: 1 }], ["transaction_items", { quantity: 1 }], ["refunds", { amount: 1 }], ["stock_movements", { quantity: 1 }], ["product_costs", { avg_cost: 1 }], ["product_stock", { on_hand: 999 }]]) {
      await fails(owner.client.from(t).update(patch).not(t === "product_stock" || t === "product_costs" ? "product_id" : "id", "is", null), /42501/);
    }
    await fails(owner.client.from("transactions").delete().eq("event_id", eventId), /42501/);
  });
  test("only owners can write to storage", async () => {
    const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
    await fails(staff.client.storage.from("catalog").upload(`t/${randomUUID()}.png`, png), /row-level security/);
    await fails(anon.storage.from("catalog").upload(`t/${randomUUID()}.png`, png), /row-level security/);
    await must(owner.client.storage.from("catalog").upload(`t/${randomUUID()}.png`, png));
  });
  test("low-stock alerts fire once when the threshold is crossed", async () => {
    const id = await product({ stock: 5 });
    const { name } = await must(owner.client.from("products").select("name").eq("id", id).single());
    for (let i = 0; i < 5; i += 1) await must(sell(staff, [[id, 1]], 100_000));
    const rows = await must(staff.client.from("notifications").select("type").like("title", `${name} %`).order("id"));
    assert.deepEqual(rows.map((r) => r.type), ["low_stock", "out_of_stock"]);
  });
});

describe("audit regressions", () => {
  test("rupiah amounts are never misread", () => {
    for (const text of ["120000", "120.000", "120,000", "120 000", "Rp 120.000", "Rp120.000,00", "120000.00", "120.000,-"]) assert.equal(parseRupiah(text), 120_000, text);
    for (const text of ["1.5", "12.00.000", "1.2345", "-5", "", "abc", "1,000.50", "120.000,5"]) assert.equal(parseRupiah(text), null, text);
  });
  test("a retry key cannot hide a changed receipt or refund", async () => {
    const id = await product();
    const key = randomUUID();
    await receive(id, 5, 40_000, key);
    const again = (cost) => owner.client.rpc("receive_stock", { p_product_id: id, p_quantity: 5, p_unit_cost: cost, p_note: "", p_idempotency_key: key });
    await must(again(40_000));
    await fails(again(45_000), /IDEMPOTENCY_CONFLICT/);
    const { transaction_id } = await must(sell(staff, [[id, 3]], 300_000));
    const [item] = await must(owner.client.from("transaction_items").select("id").eq("transaction_id", transaction_id));
    const refundKey = randomUUID();
    const refund = (quantity) => owner.client.rpc("refund_sale", { p_transaction_id: transaction_id, p_items: [{ item_id: item.id, quantity, restock: true }], p_reason: "defect", p_idempotency_key: refundKey });
    await must(refund(1));
    await must(refund(1));
    await fails(refund(2), /IDEMPOTENCY_CONFLICT/);
    assert.equal(await stockOf(id), 3);
  });
  test("an event with sales cannot be cancelled, even while a sale is being recorded", async () => {
    const id = await product({ stock: 20 });
    const cancel = (event) => owner.client.from("events").update({ status: "cancelled" }).eq("id", event);
    const event = await newEvent();
    const sale = await must(sell(staff, [[id, 1]], 100_000, { p_event_id: event }));
    await fails(cancel(event), /EVENT_HAS_SALES/);
    await must(owner.client.rpc("cancel_sale", { p_transaction_id: sale.transaction_id, p_reason: "test" }));
    await must(cancel(event));
    await Promise.all(Array.from({ length: 6 }, async () => {
      const raced = await newEvent();
      const [sold, cancelled] = await Promise.all([sell(staff, [[id, 1]], 100_000, { p_event_id: raced }), cancel(raced)]);
      assert.ok(Boolean(sold.error) !== Boolean(cancelled.error), "exactly one of the two must win");
    }));
  });
  test("an event report lists every product, beyond 50", async () => {
    const event = await newEvent();
    const ids = await Promise.all(Array.from({ length: 55 }, () => product({ stock: 1 })));
    await must(sell(staff, ids.map((id) => [id, 1]), 5_500_000, { p_event_id: event }));
    const rows = await must(owner.client.rpc("report_breakdown", { p_dimension: "product", p_from: null, p_to: null, p_event_id: event }));
    assert.equal(rows.length, 55);
    assert.equal(rows.reduce((sum, r) => sum + r.revenue, 0), (await summary(event)).revenue);
  });
  test("staff and new accounts cannot write to any business table", async () => {
    const rows = {
      products: { sku: "x", name: "xx", slug: "xx", price: 1, category_id: categoryId }, characters: { name: "x", slug: "x" }, categories: { name: "x", slug: "x" },
      events: { name: "xx", location: "xx", starts_on: "2026-12-27", ends_on: "2026-12-27" }, event_expenses: { event_id: eventId, category: "other", amount: 1, spent_on: "2026-12-27" },
      product_images: { product_id: await product(), path: "x" }, character_images: { character_id: randomUUID(), path: "characters/x" }, transactions: { code: "x" }, transaction_items: { quantity: 1 }, refunds: { amount: 1 }, stock_movements: { quantity: 1 }, notifications: { title: "x" }, profiles: { email: "x" },
    };
    for (const who of [staff, inactive]) {
      for (const [table, row] of Object.entries(rows)) {
        await fails(who.client.from(table).insert(row), /42501/);
        const { data } = await who.client.from(table).delete().not("id", "is", null).select("id");
        assert.equal(data?.length ?? 0, 0, `${table} rows deleted`);
      }
      const { data } = await who.client.from("business_settings").update({ whatsapp_number: "628111111111" }).eq("id", true).select("id");
      assert.equal(data?.length ?? 0, 0);
    }
  });
  test("a licensed photo needs its full credit, and only owners change character photos", async () => {
    const character = await must(admin.from("characters").insert({ name: `Photo ${run}`, slug: `photo-${run}` }).select("id").single());
    const row = { character_id: character.id, path: `characters/${run}.jpg` };
    await fails(owner.client.from("character_images").insert({ ...row, credit_author: "Someone" }), /23514/);
    await fails(owner.client.from("character_images").insert({ ...row, path: "https://example.com/x.jpg" }), /23514/);
    const image = await must(owner.client.from("character_images").insert(row).select("id").single());
    assert.equal((await must(staff.client.from("character_images").update({ alt: "x" }).eq("id", image.id).select("id"))).length, 0);
    assert.equal((await must(anon.from("character_images").select("id").eq("id", image.id))).length, 1);
    await must(owner.client.from("characters").delete().eq("id", character.id));
    assert.equal((await must(admin.from("character_images").select("id").eq("id", image.id))).length, 0);
  });
  test("internal functions are closed to every API role, and sign-up is off", async () => {
    const sql = `select coalesce(string_agg(p.oid::regprocedure::text, ', '), '') as open from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where (n.nspname = 'private' and p.proname not in ('is_staff', 'is_owner') and has_function_privilege('authenticated', p.oid, 'execute'))
         or (n.nspname in ('private', 'public') and p.proname not in ('is_staff', 'is_owner') and has_function_privilege('anon', p.oid, 'execute'))`;
    const out = execFileSync("docker", ["exec", "supabase_db_trinketism", "psql", "-U", "postgres", "-Atc", sql], { encoding: "utf8" }).trim();
    assert.equal(out, "");
    await fails(anon.auth.signUp({ email: `public-${run}@test.local`, password }), /signup_disabled/);
  });
});
