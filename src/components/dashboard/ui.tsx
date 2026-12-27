import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/format";

/** Building blocks for dashboard pages: calm, dense, consistent. */
export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 print:hidden">
      {back && <Link href={back.href} className="inline-block py-1.5 text-sm font-bold text-orange-ink underline-offset-4 hover:underline">← {back.label}</Link>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-ink-soft">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ title, actions, children, className, flush }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cx("min-w-0 rounded-lg border border-line bg-paper", className)}>
      {title && (
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line px-5 py-2">
          <h2 className="font-sans text-base tracking-normal">{title}</h2>
          {actions}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-lg border border-line bg-paper p-4 sm:p-5">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className={cx("mt-1 text-xl font-extrabold sm:text-2xl", tone === "good" && "text-good", tone === "bad" && "text-bad")}>{value}</p>
      {note && <p className="mt-1 text-sm text-ink-soft">{note}</p>}
    </div>
  );
}
export const StatRow = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;

export function Table({ head, children, caption }: { head: (string | { label: string; right?: boolean })[]; children: ReactNode; caption: string }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-left tabular-nums [&_td]:px-5 [&_td]:py-3 [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((h, i) => {
              const { label, right } = typeof h === "string" ? { label: h, right: false } : h;
              return <th key={i} scope="col" className={cx("px-5 py-2.5 text-sm font-bold whitespace-nowrap text-ink-soft", right && "text-right")}>{label || <span className="sr-only">Actions</span>}</th>;
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-ink-soft">{children}</div>}
    </div>
  );
}

const tones = {
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  neutral: "bg-line/70 text-ink",
} as const;
export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap", tones[tone])}>{children}</span>;
}

export const labels = {
  product: { draft: ["Draft", "neutral"], published: ["Published", "good"], archived: ["Archived", "bad"] },
  event: { planned: ["Planned", "neutral"], active: ["Active", "good"], completed: ["Completed", "neutral"], cancelled: ["Cancelled", "bad"] },
  sale: { completed: ["Completed", "good"], cancelled: ["Cancelled", "bad"], partially_refunded: ["Partly refunded", "warn"], refunded: ["Refunded", "bad"] },
} as const;
export function StatusBadge<K extends keyof typeof labels>({ kind, value }: { kind: K; value: keyof (typeof labels)[K] }) {
  const [label, tone] = labels[kind][value] as readonly [string, keyof typeof tones];
  return <Badge tone={tone}>{label}</Badge>;
}

export const textLink = "font-bold text-orange-ink underline-offset-4 hover:underline";
export const filterControl = "min-h-11 rounded-md border-2 border-line-strong bg-paper px-3";

export function Pager({ page, total, size, href }: { page: number; total: number; size: number; href: (page: number) => string }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between border-t border-line px-5 py-3">
      {page > 1 ? <Link href={href(page - 1)} className={cx(textLink, "py-2")}>← Previous</Link> : <span />}
      <span className="text-sm text-ink-soft tabular-nums">Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className={cx(textLink, "py-2")}>Next →</Link> : <span />}
    </nav>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <div className="skeleton mb-6 h-9 w-56" />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="skeleton h-80" />
    </div>
  );
}
