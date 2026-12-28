export const TIME_ZONE = "Asia/Jakarta";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("id-ID");
const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TIME_ZONE });
// Calendar dates have no time zone, so they are formatted in UTC to avoid shifting a day.
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

export const formatRupiah = (value: number) => rupiah.format(value || 0); // "|| 0" turns -0 into 0
export const formatRupiahCompact = (value: number) => `Rp ${compact.format(value)}`;
export const formatNumber = (value: number) => integer.format(value);
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (isoDate: string) => day.format(new Date(`${isoDate}T00:00:00Z`));
export const formatDateRange = (from: string, to: string) => {
  if (from === to) return formatDate(from);
  return day.formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));
};

/**
 * "Rp 120.000", "120000", "120,000", "120.000,00" and "120.000,-" all mean 120000.
 * Separators must sit between groups of three, so "1.5" is refused, not read as 15.
 */
export function parseRupiah(text: string): number | null {
  const amount = text.trim().replace(/^rp\.?\s*/i, "").replace(/([.,]00|,-)$/, "");
  if (!/^(\d+|\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+|\d{1,3}( \d{3})+)$/.test(amount)) return null;
  const value = Number(amount.replace(/\D/g, ""));
  return Number.isSafeInteger(value) ? value : null;
}

/** Today's calendar date in Jakarta as YYYY-MM-DD. */
export const jakartaToday = () => isoDay.format(new Date());
export function shiftDate(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
