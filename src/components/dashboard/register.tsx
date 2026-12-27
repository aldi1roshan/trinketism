"use client";

import { Banknote, CheckCircle2, LoaderCircle, Minus, Plus, QrCode, Search, Trash2, TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { createSale, type SaleInput } from "@/actions/sales";
import { CategoryArt } from "@/components/brand/category-art";
import { buttonClass } from "@/components/ui/button";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import { cx, formatNumber, formatRupiah } from "@/lib/format";

type PosProduct = { id: string; name: string; sku: string; price: number; onHand: number; category: string; categorySlug: string; character: string; image: string | null };
type Props = {
  events: { id: string; name: string }[];
  initialEventId: string;
  cashier: string;
  products: PosProduct[];
  qris: { url: string | null; merchant: string | null };
};

const STORAGE_KEY = "trinketism-register";
type Saved = { eventId: string; cart: Record<string, number>; unconfirmed: SaleInput | null };
function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Saved> | null;
    return { eventId: saved?.eventId ?? "", cart: saved?.cart ?? {}, unconfirmed: saved?.unconfirmed ?? null };
  } catch {
    return { eventId: "", cart: {}, unconfirmed: null };
  }
}

const noSubscription = () => () => {};
/** The cart lives in localStorage, so the register only renders in the browser. */
export function Register(props: Props) {
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  return mounted ? <RegisterScreen {...props} /> : <div role="status" aria-label="Opening register" className="skeleton h-[70dvh]" />;
}

type Done = { id: string; code: string; total: number; change: number | null };

function RegisterScreen({ events, initialEventId, cashier, products, qris }: Props) {
  const router = useRouter();
  const [saved] = useState(load);
  const isOpen = (id: string) => events.some((e) => e.id === id);
  const [eventId, setEventId] = useState(() => [initialEventId, saved.eventId].find(isOpen) ?? (events.length === 1 ? events[0].id : ""));
  const [cart, setCart] = useState(saved.cart);
  // A sale whose outcome we never heard back about. It is kept, with its key,
  // until the server confirms or rejects it, so it can never be recorded twice.
  const [unconfirmed, setUnconfirmed] = useState(saved.unconfirmed);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [method, setMethod] = useState<"cash" | "qris" | null>(null);
  const [cash, setCash] = useState("");
  const [verified, setVerified] = useState(false);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  useCloseOnHide(dialog);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ eventId, cart, unconfirmed } satisfies Saved));
    } catch {
      // Private browsing or full storage: the register still works, it just won't survive a reload.
    }
  }, [eventId, cart, unconfirmed]);
  useEffect(() => {
    if (unconfirmed && !dialog.current?.open) dialog.current?.showModal();
  }, [unconfirmed]);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const lines = Object.entries(cart).flatMap(([id, quantity]) => {
    const product = byId.get(id);
    return product ? [{ product, quantity }] : [];
  });
  const total = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const units = lines.reduce((sum, l) => sum + l.quantity, 0);
  const shortage = lines.find((l) => l.quantity > l.product.onHand);
  const categories = [...new Set(products.map((p) => p.category))];
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = products.filter(
    (p) => (!category || p.category === category) && words.every((w) => `${p.name} ${p.sku} ${p.character}`.toLowerCase().includes(w)),
  );

  function change(product: PosProduct, by: number) {
    setCart((current) => {
      const quantity = Math.min((current[product.id] ?? 0) + by, by > 0 ? product.onHand : Infinity);
      const next = { ...current, [product.id]: quantity };
      if (quantity <= 0) delete next[product.id];
      return next;
    });
  }
  /** Barcode scanners type the SKU and press Enter. */
  function scan() {
    const code = search.trim().toLowerCase();
    const match = products.find((p) => p.sku.toLowerCase() === code) ?? (visible.length === 1 ? visible[0] : undefined);
    if (match && match.onHand > (cart[match.id] ?? 0)) {
      change(match, 1);
      setSearch("");
    }
  }
  function openPayment() {
    setError(""); setDone(null); setMethod(null); setCash(""); setVerified(false); setReference("");
    dialog.current?.showModal();
  }
  function closePayment() {
    if (pending || unconfirmed) return;
    dialog.current?.close();
    if (done) searchBox.current?.focus();
  }

  const cashAmount = Number(cash.replace(/\D/g, "")) || 0;
  function submit(sale: SaleInput) {
    setError("");
    // Saved before sending: even if the tab dies mid-request, the retry reuses this key.
    setUnconfirmed(sale);
    start(async () => {
      const result = await createSale(sale).catch(() => ({ ok: false as const, uncertain: true, message: "The connection dropped before the sale was confirmed." }));
      if (result.ok) {
        setUnconfirmed(null);
        setCart({});
        setDone(result);
        router.refresh();
      } else {
        setError(result.message);
        if (!result.uncertain) {
          setUnconfirmed(null);
          router.refresh();
        }
      }
    });
  }
  const confirm = () =>
    method && submit({
      idempotencyKey: crypto.randomUUID(), eventId, method,
      items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      expectedTotal: total, cashReceived: method === "cash" ? cashAmount : null,
      qrisVerified: method === "qris" && verified, qrisReference: reference,
    });
  // Exact, then the next amounts reachable with 50k and 100k notes.
  const quickCash = [...new Set([total, ...[50_000, 100_000].map((n) => (Math.floor(total / n) + 1) * n)])];

  const blocked = !eventId ? "Choose the event first" : shortage ? `Not enough ${shortage.product.name}` : "";
  const checkout = (
    <div>
      {blocked && units > 0 && <p className="mb-2 text-sm font-bold text-bad" role="status">{blocked}</p>}
      <div className="flex items-center gap-3">
        <a href="#cart" className="flex-1 lg:pointer-events-none">
          <span className="block text-sm text-ink-soft">{units} {units === 1 ? "item" : "items"}</span>
          <span className="text-xl font-extrabold tabular-nums">{formatRupiah(total)}</span>
        </a>
        <button type="button" onClick={openPayment} disabled={units === 0 || Boolean(blocked)} className={buttonClass({ size: "lg" })}>Take payment</button>
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_23rem] lg:gap-6">
      <div className="min-w-0 pb-28 lg:pb-0">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl">Point of sale</h1>
          <select aria-label="Event" value={eventId} onChange={(e) => setEventId(e.target.value)} className={cx("ml-auto min-h-11 max-w-full rounded-md border-2 bg-paper px-3 font-bold", eventId ? "border-line-strong" : "border-orange-ink")}>
            <option value="" disabled>Choose the event…</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input
            ref={searchBox} type="search" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && scan()}
            aria-label="Search or scan a product" placeholder="Search, or scan a SKU" className="min-h-12 w-full rounded-md border-2 border-line-strong bg-paper pr-4 pl-11"
          />
        </div>
        <div role="group" aria-label="Product type" className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {["", ...categories].map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={cx("min-h-10 shrink-0 rounded-full border-2 px-4 text-sm font-bold", category === c ? "border-ink bg-ink text-cream" : "border-line bg-paper")}>
              {c || "All"}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="rounded-lg border border-line bg-paper px-6 py-12 text-center text-ink-soft">{products.length ? "No products match." : "No products yet. Add products and receive stock first."}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((p) => {
              const inCart = cart[p.id] ?? 0;
              const left = p.onHand - inCart;
              return (
                <li key={p.id}>
                  <button
                    type="button" onClick={() => change(p, 1)} disabled={left <= 0}
                    className={cx("relative flex h-full w-full flex-col rounded-lg border-2 bg-paper p-2.5 text-left active:bg-butter disabled:cursor-not-allowed", inCart ? "border-orange" : "border-line")}
                  >
                    <span className={cx("relative mb-2 block aspect-[4/3] w-full overflow-hidden rounded-md bg-butter", p.onHand === 0 && "opacity-50")}>
                      {p.image ? <Image src={p.image} alt="" fill sizes="200px" className="object-cover" /> : <CategoryArt slug={p.categorySlug} className="mx-auto h-full py-2" />}
                    </span>
                    <span className="line-clamp-2 leading-tight font-bold">{p.name}</span>
                    <span className="mt-auto flex w-full flex-wrap items-baseline justify-between gap-x-2 pt-1.5 tabular-nums">
                      <span className="font-extrabold">{formatRupiah(p.price)}</span>
                      <span className={cx("text-sm", left <= 0 ? "font-bold text-bad" : "text-ink-soft")}>{p.onHand === 0 ? "Sold out" : `${left} left`}</span>
                    </span>
                    {inCart > 0 && <span className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-orange font-extrabold">{inCart}<span className="sr-only"> in cart</span></span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <aside aria-label="Cart" id="cart" className="scroll-mt-16 pb-24 lg:sticky lg:top-8 lg:h-[calc(100dvh-4rem)] lg:pb-0">
        <div className="flex max-h-full flex-col rounded-lg border border-line bg-paper">
          <div className="flex min-h-13 items-center justify-between border-b border-line px-4">
            <h2 className="font-sans text-base tracking-normal">Cart{units > 0 && ` (${units})`}</h2>
            {units > 0 && <button type="button" onClick={() => setCart({})} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-bad"><Trash2 className="size-4" /> Clear</button>}
          </div>
          {lines.length === 0 ? <p className="px-4 py-10 text-center text-ink-soft">Tap a product to add it.</p> : (
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {lines.map(({ product: p, quantity }) => (
                <li key={p.id} className="flex items-center gap-2 border-b border-line px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-bold">{p.name}</span>
                    <span className="text-sm text-ink-soft tabular-nums">{formatRupiah(p.price * quantity)}</span>
                    {quantity > p.onHand && <span className="block text-sm font-bold text-bad">Only {p.onHand} left</span>}
                  </span>
                  <button type="button" onClick={() => change(p, -1)} aria-label={`One less ${p.name}`} className="grid size-11 place-items-center rounded-full border-2 border-line"><Minus className="size-4" /></button>
                  <span className="w-6 text-center font-extrabold tabular-nums">{quantity}</span>
                  <button type="button" onClick={() => change(p, 1)} disabled={quantity >= p.onHand} aria-label={`One more ${p.name}`} className="grid size-11 place-items-center rounded-full border-2 border-line disabled:opacity-40"><Plus className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="hidden p-4 lg:block">{checkout}</div>
        </div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">{checkout}</div>

      <dialog
        ref={dialog} aria-label={done ? "Sale complete" : "Payment"} onCancel={(e) => (pending || unconfirmed) && e.preventDefault()}
        className="max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-md rounded-xl bg-paper p-6 shadow-lift backdrop:bg-ink/60"
      >
        {done ? (
          <div className="text-center" role="status">
            <CheckCircle2 className="mx-auto size-14 text-good" aria-hidden />
            <h2 className="mt-3 text-2xl">Sale recorded</h2>
            <p className="mt-1 text-ink-soft">{done.code}, {formatRupiah(done.total)}</p>
            {done.change !== null && <p className="mt-5 rounded-lg bg-butter py-4"><span className="block">Change to give</span><span className="text-4xl font-extrabold tabular-nums">{formatRupiah(done.change)}</span></p>}
            <button type="button" autoFocus onClick={closePayment} className={buttonClass({ size: "lg" }, "mt-6 w-full")}>Next customer</button>
            <Link href={`/dashboard/transactions/${done.id}`} className="mt-2 inline-block py-2 font-bold text-orange-ink underline underline-offset-4">View receipt</Link>
          </div>
        ) : unconfirmed && !pending ? (
          <div role="alert">
            <TriangleAlert className="size-10 text-warn" aria-hidden />
            <h2 className="mt-3 text-2xl">Not confirmed yet</h2>
            <p className="mt-2">{error || "The last sale was interrupted before it was confirmed."} Total: <strong>{formatRupiah(unconfirmed.expectedTotal)}</strong>.</p>
            <p className="mt-2">Check your connection and try again. It&apos;s safe: the sale can&apos;t be recorded twice.</p>
            <button type="button" onClick={() => submit(unconfirmed)} className={buttonClass({ size: "lg" }, "mt-6 w-full")}>Try again</button>
          </div>
        ) : (
          <>
            <p className="text-ink-soft">Total to pay</p>
            <p className="font-display text-4xl tabular-nums">{formatRupiah(unconfirmed?.expectedTotal ?? total)}</p>
            <div role="group" aria-label="Payment method" className="mt-5 grid grid-cols-2 gap-3">
              {([["cash", "Cash", Banknote], ["qris", "QRIS", QrCode]] as const).map(([value, label, Icon]) => (
                <button key={value} type="button" disabled={pending} aria-pressed={method === value} onClick={() => { setMethod(value); setError(""); setVerified(false); }} className={cx("flex min-h-16 items-center justify-center gap-2 rounded-lg border-3 text-lg font-bold", method === value ? "border-orange bg-peach/50" : "border-line")}>
                  <Icon className="size-6" aria-hidden /> {label}
                </button>
              ))}
            </div>
            {method === "cash" && (
              <div className="mt-5">
                <label htmlFor="cash" className="mb-1.5 block font-bold">Cash received</label>
                <input id="cash" autoFocus inputMode="numeric" autoComplete="off" value={cash ? formatNumber(cashAmount) : ""} onChange={(e) => setCash(e.target.value.replace(/\D/g, "").slice(0, 11))} className="min-h-14 w-full rounded-md border-2 border-line-strong bg-paper px-4 text-right text-2xl font-extrabold tabular-nums" />
                <div className="mt-2 flex flex-wrap gap-2">
                  {quickCash.map((amount, i) => <button key={amount} type="button" onClick={() => setCash(String(amount))} className={buttonClass({ variant: "secondary", size: "sm" }, "min-h-11")}>{i === 0 ? "Exact" : formatNumber(amount)}</button>)}
                </div>
                <p className="mt-4 flex justify-between text-lg" aria-live="polite">
                  {cash && cashAmount < total ? <><span>Still short</span><strong className="text-bad tabular-nums">{formatRupiah(total - cashAmount)}</strong></> : <><span>Change</span><strong className="tabular-nums">{formatRupiah(cash ? cashAmount - total : 0)}</strong></>}
                </p>
              </div>
            )}
            {method === "qris" && (
              <div className="mt-5">
                {qris.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed URL to a private file
                  <img src={qris.url} alt="QRIS code for the customer to scan" className="mx-auto max-h-72 rounded-md" />
                ) : <p className="rounded-md bg-butter px-4 py-3">Use the printed QRIS code at the booth. An owner can add it here under Settings.</p>}
                {qris.merchant && <p className="mt-2 text-center font-bold">{qris.merchant}</p>}
                <label className="mt-4 flex items-start gap-3 rounded-lg border-2 border-line-strong p-3">
                  <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-orange-ink" />
                  <span><strong>I see {formatRupiah(total)} in GoPay Business</strong><span className="block text-sm text-ink-soft">This app can&apos;t check QRIS payments. Your name is recorded as the person who did.</span></span>
                </label>
                <label className="mt-3 block"><span className="mb-1 block font-bold">Reference <span className="font-normal text-ink-soft">(optional)</span></span><input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} autoComplete="off" className="min-h-11 w-full rounded-md border-2 border-line-strong bg-paper px-3" /></label>
              </div>
            )}
            {error && <p role="alert" className="mt-4 rounded-md bg-bad-soft px-4 py-3 font-semibold text-bad">{error}</p>}
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={closePayment} disabled={pending} className={buttonClass({ variant: "secondary", size: "lg" })}>Back</button>
              <button type="button" onClick={confirm} disabled={pending || !method || (method === "cash" ? !cash || cashAmount < total : !verified)} className={buttonClass({ size: "lg" }, "flex-1")}>
                {pending && <LoaderCircle className="size-5 animate-spin" aria-hidden />} {pending ? "Recording…" : "Complete sale"}
              </button>
            </div>
            <p className="mt-3 text-center text-sm text-ink-soft">Cashier: {cashier}</p>
          </>
        )}
      </dialog>
    </div>
  );
}
