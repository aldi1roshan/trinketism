import { formatRupiah } from "@/lib/format";

type Summary = { gross_sales: number; refunds: number; revenue: number; cogs: number; gross_profit: number; expenses: number; net_profit: number };

/** Revenue − COGS − event expenses, laid out so the arithmetic can be followed. */
export function ProfitStatement({ s }: { s: Summary }) {
  const rows: [string, number, "line" | "total"][] = [
    ["Sales", s.gross_sales, "line"],
    ["Refunds", -s.refunds, "line"],
    ["Revenue", s.revenue, "total"],
    ["Cost of products sold (HPP)", -s.cogs, "line"],
    ["Gross profit", s.gross_profit, "total"],
    ["Event expenses", -s.expenses, "line"],
    ["Net profit", s.net_profit, "total"],
  ];
  return (
    <dl className="tabular-nums">
      {rows.map(([label, value, kind]) => (
        <div key={label} className={`flex justify-between gap-4 py-2 ${kind === "total" ? "border-t border-line font-extrabold" : "text-ink-soft"}`}>
          <dt>{label}</dt>
          <dd className={kind === "total" && value < 0 ? "text-bad" : ""}>{formatRupiah(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
