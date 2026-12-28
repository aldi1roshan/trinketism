import "server-only";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Shared dashboard reads. All run as the signed-in user, under RLS. */

export const param = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
export const pageParam = (value: string | string[] | undefined) => Math.min(Math.max(Number.parseInt(param(value), 10) || 1, 1), 10_000);
export const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
export const isDate = (value: string) => z.iso.date().safeParse(value).success; // rejects 31 February
/** Strips characters that carry meaning in PostgREST filters and LIKE patterns. */
export const searchTerm = (value: string) => value.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().slice(0, 80);
export function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Runs a paged query. A page past the end (an old link, or rows since removed) goes back to the first one. */
export async function getPage<T>(query: PromiseLike<{ data: T[] | null; count: number | null; error: { code: string; message: string } | null }>, firstPage: string) {
  const { data, count, error } = await query;
  if (error?.code === "PGRST103") redirect(firstPage);
  if (error || !data) throw new Error(`Could not load the list: ${error?.message}`);
  return { data, count: count ?? 0 };
}

export async function getEventOptions() {
  const db = await createClient();
  const { data } = await db.from("events").select("id, name, status, starts_on").order("starts_on", { ascending: false }).limit(200).throwOnError();
  return data;
}

export async function getGroups() {
  const db = await createClient();
  const [characters, categories] = await Promise.all([
    db.from("characters").select("id, name, slug, images:character_images(id, path, credit_author, credit_license)").order("sort_order").order("name")
      .order("sort_order", { referencedTable: "character_images" }).throwOnError(),
    db.from("categories").select("id, name, slug").order("sort_order").order("name").throwOnError(),
  ]);
  return { characters: characters.data, categories: categories.data };
}

type Range = { from?: string; to?: string; eventId?: string };
const args = ({ from, to, eventId }: Range) => ({ p_from: from as string, p_to: to as string, p_event_id: eventId });

export async function getSummary(range: Range) {
  const db = await createClient();
  // Omitted bounds must arrive as SQL nulls, which JSON drops when undefined.
  const { data } = await db.rpc("report_summary", { ...args(range), p_from: (range.from ?? null) as string, p_to: (range.to ?? null) as string }).single().throwOnError();
  return data;
}
export async function getDaily(range: Required<Pick<Range, "from" | "to">> & Range) {
  const { data } = await (await createClient()).rpc("report_daily", args(range)).throwOnError();
  return data;
}
export async function getBreakdown(dimension: "product" | "character" | "category", range: Range) {
  const { data } = await (await createClient())
    .rpc("report_breakdown", { p_dimension: dimension, ...args(range), p_from: (range.from ?? null) as string, p_to: (range.to ?? null) as string })
    .throwOnError();
  return data;
}
