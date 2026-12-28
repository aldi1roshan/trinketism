import { z } from "zod";
import { formatRupiah, parseRupiah } from "@/lib/format";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

/** Business errors raised by the database functions, in plain language. */
const messages: Record<string, string> = {
  NOT_AUTHORIZED: "You don't have permission to do that.",
  INVALID_INPUT: "Some of the details aren't valid. Check them and try again.",
  LAST_OWNER: "There must always be at least one active owner.",
  USER_NOT_FOUND: "That user no longer exists.",
  PRODUCT_NOT_FOUND: "One of the products is no longer available. Refresh and try again.",
  EVENT_NOT_FOUND: "That event no longer exists.",
  EVENT_HAS_SALES: "This event has sales. Mark it as completed instead.",
  RECORD_NOT_FOUND: "That record no longer exists. Refresh the page.",
  EVENT_NOT_ACTIVE: "This event isn't open for sales. Ask an owner to set it to Active.",
  PRICE_CHANGED: "A price changed since you opened the register. The cart has been updated; check the new total.",
  INSUFFICIENT_CASH: "The cash received is less than the total.",
  QRIS_NOT_VERIFIED: "Confirm the payment in GoPay Business first.",
  IDEMPOTENCY_CONFLICT: "An earlier version of this entry was already saved. Check the records before entering it again.",
  REASON_REQUIRED: "Enter a reason.",
  TRANSACTION_NOT_FOUND: "That transaction no longer exists.",
  ALREADY_REFUNDED: "This sale has refunds, so it can't be cancelled. Refund the remaining items instead.",
  ALREADY_CANCELLED: "This sale was already cancelled.",
  REFUND_EXCEEDS_SOLD: "You can't refund more than was sold.",
};

type DbError = { message: string; code?: string; details?: string | null; hint?: string | null };

/** Undefined when the error is not a known business rule (e.g. a lost connection). */
export function businessMessage(error: DbError): string | undefined {
  if (error.message === "INSUFFICIENT_STOCK") {
    return `Not enough stock for ${error.details ?? "one of the products"}: ${error.hint ?? 0} left.`;
  }
  return messages[error.message];
}

export function dbFailure(error: DbError, overrides: Record<string, string> = {}): ActionResult<never> {
  const known = overrides[error.code ?? ""] ?? businessMessage(error);
  if (known) return { ok: false, message: known };
  // A check constraint or a number out of range: the database refused the value.
  if (error.code === "23514" || error.code === "22003") return { ok: false, message: messages.INVALID_INPUT };
  if (error.code === "42501") return { ok: false, message: messages.NOT_AUTHORIZED };
  console.error("Database error", error.code, error.message);
  return { ok: false, message: "Something went wrong and nothing was saved. Please try again." };
}

export function invalid(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[String(issue.path[0] ?? "")] ??= issue.message;
  return { ok: false, message: "Check the highlighted fields.", fieldErrors };
}

/** Shared form-field parsers. */
export const f = {
  id: z.uuid("Choose an option"),
  optionalId: z.union([z.literal("").transform(() => null), z.uuid()]).nullish().transform((v) => v ?? null),
  text: (max: number, min = 1) =>
    z.string().trim().min(min, min > 1 ? `Use at least ${min} characters` : "This is required").max(max, `Keep this under ${max} characters`),
  optionalText: (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`).nullish().transform((v) => v || null),
  rupiah: (max = 1_000_000_000) => z.string().transform((v, ctx) => {
    const amount = parseRupiah(v);
    if (amount === null || amount > max) {
      ctx.addIssue({ code: "custom", message: amount === null ? "Enter an amount in whole rupiah, such as 120.000" : `The most you can enter is ${formatRupiah(max)}` });
      return z.NEVER;
    }
    return amount;
  }),
  quantity: z.coerce.number("Enter a number").int("Use a whole number").min(1, "Must be at least 1").max(100_000, "That's too many"),
  date: z.iso.date("Choose a date"),
  checkbox: z.string().nullish().transform((v) => v === "on"),
};
