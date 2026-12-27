import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isDate, isUuid } from "@/lib/data/dashboard";
import { formatDateTime, shiftDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const PAGE = 500;

/** Quotes a value and defuses text that a spreadsheet would run as a formula. */
function cell(value: string | number | null) {
  if (typeof value === "number") return String(value);
  const text = value ?? "";
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.isOwner) return new Response("Not allowed", { status: 403 });
  const { searchParams } = request.nextUrl;
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const event = searchParams.get("event") ?? "";
  if (!isDate(from) || !isDate(to) || from > to || (event && !isUuid(event))) return new Response("Invalid date range", { status: 400 });

  const db = await createClient();
  const lines = [["Transaction", "Date", "Event", "Cashier", "Payment", "Status", "SKU", "Product", "Quantity", "Refunded quantity", "Unit price", "Line total"].map(cell).join(",")];
  for (let offset = 0; ; offset += PAGE) {
    let query = db
      .from("transactions")
      .select("code, created_at, cashier_name, payment_method, status, event:events(name), items:transaction_items(product_sku, product_name, quantity, refunded_quantity, unit_price, line_total)")
      .gte("created_at", `${from}T00:00:00+07:00`)
      .lt("created_at", `${shiftDate(to, 1)}T00:00:00+07:00`)
      .order("created_at")
      .order("id")
      .range(offset, offset + PAGE - 1);
    if (event) query = query.eq("event_id", event);
    const { data } = await query.throwOnError();
    for (const t of data) {
      for (const i of t.items) {
        lines.push([t.code, formatDateTime(t.created_at), t.event.name, t.cashier_name, t.payment_method, t.status, i.product_sku, i.product_name, i.quantity, i.refunded_quantity, i.unit_price, i.line_total].map(cell).join(","));
      }
    }
    if (data.length < PAGE) break;
  }
  // The byte order mark makes Excel read the file as UTF-8.
  return new Response(`\uFEFF${lines.join("\r\n")}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="trinketism-sales-${from}-to-${to}.csv"`, "Cache-Control": "private, no-store" },
  });
}
