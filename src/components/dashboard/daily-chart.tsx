"use client";

import { useState } from "react";
import { formatDate, formatRupiah, formatRupiahCompact } from "@/lib/format";

type Day = { day: string; revenue: number; gross_profit: number; transactions: number };

function niceMax(value: number) {
  if (value <= 0) return 100_000;
  const step = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((m) => m >= value)!;
}

/** Daily revenue columns. Hover or arrow through the days; the table holds every value. */
export function DailyChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...days.map((d) => d.revenue)));
  const min = Math.min(0, ...days.map((d) => d.revenue)); // a refund-only day goes below zero
  const span = max - min;
  const y = (value: number) => ((max - value) / span) * 100;
  const labelEvery = Math.ceil(days.length / 5);
  const shown = active === null ? null : days[active];

  return (
    <figure>
      <figcaption className="mb-3 min-h-12" aria-live="polite">
        {shown ? (
          <><span className="font-bold">{formatDate(shown.day)}</span><span className="block text-sm text-ink-soft">{formatRupiah(shown.revenue)} revenue, {formatRupiah(shown.gross_profit)} gross profit, {shown.transactions} {shown.transactions === 1 ? "sale" : "sales"}</span></>
        ) : <span className="text-sm text-ink-soft">Point at a day for its figures.</span>}
      </figcaption>
      <div className="flex gap-2">
        <div className="relative w-16 shrink-0 text-right text-xs text-ink-soft tabular-nums" aria-hidden>
          {[max, max / 2, 0].map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>{formatRupiahCompact(tick)}</span>)}
        </div>
        <div
          role="group" tabIndex={0} aria-label="Daily revenue chart. Use the left and right arrow keys to read each day."
          onKeyDown={(e) => {
            const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (by) { e.preventDefault(); setActive((i) => Math.min(days.length - 1, Math.max(0, i === null ? (by > 0 ? 0 : days.length - 1) : i + by))); }
          }}
          onBlur={() => setActive(null)} onMouseLeave={() => setActive(null)} className="relative h-56 min-w-0 flex-1 rounded-sm"
        >
          {[max, max / 2, 0].map((tick) => <div key={tick} className={`absolute inset-x-0 border-t ${tick === 0 ? "border-line-strong" : "border-line"}`} style={{ top: `${y(tick)}%` }} />)}
          <div className="absolute inset-0 flex">
            {days.map((d, i) => (
              <div key={d.day} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} className="relative flex-1">
                {d.revenue !== 0 && (
                  <div
                    className={`absolute inset-x-px mx-auto max-w-6 ${d.revenue > 0 ? "rounded-t-[4px]" : "rounded-b-[4px]"} ${active === i ? "bg-orange-ink" : "bg-[#cf6a2b]"}`}
                    style={{ top: `${y(Math.max(0, d.revenue))}%`, height: `max(2px, ${(Math.abs(d.revenue) / span) * 100}%)` }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 ml-18 flex text-xs text-ink-soft" aria-hidden>
        {days.map((d, i) => <span key={d.day} className="min-w-0 flex-1 whitespace-nowrap">{i % labelEvery === 0 ? formatDate(d.day).replace(/ \d{4}$/, "") : ""}</span>)}
      </div>
      <details className="mt-4">
        <summary className="w-fit py-1 text-sm font-bold text-orange-ink">View as table</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full text-left text-sm tabular-nums [&_td]:py-1.5 [&_td]:pr-4 [&_th]:py-1.5 [&_th]:pr-4">
            <thead><tr><th scope="col">Day</th><th scope="col">Revenue</th><th scope="col">Gross profit</th><th scope="col">Sales</th></tr></thead>
            <tbody>{days.map((d) => <tr key={d.day} className="border-t border-line"><td>{formatDate(d.day)}</td><td>{formatRupiah(d.revenue)}</td><td>{formatRupiah(d.gross_profit)}</td><td>{d.transactions}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
