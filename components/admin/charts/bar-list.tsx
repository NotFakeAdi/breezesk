import Link from "next/link";
import { formatNumber } from "../format";

/**
 * Ranked horizontal bars (label, value, share) — HTML, no hooks, so it
 * renders in Server Components. Values are printed, so no tooltip is needed.
 */
export function BarList({
  rows,
  total,
  unit = "views",
  emptyLabel = "No data for this period.",
}: {
  rows: { key: string; label: string; value: number; href?: string; note?: string }[];
  /** Denominator for the share column; defaults to the sum of rows. */
  total?: number;
  unit?: string;
  emptyLabel?: string;
}) {
  const sum = total ?? rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length || sum === 0) return <p className="py-6 text-sm text-muted">{emptyLabel}</p>;
  return (
    <ol className="divide-y divide-rule-soft">
      {rows.map((r) => {
        const share = sum ? Math.round((r.value / sum) * 100) : 0;
        return (
          <li key={r.key} className="py-2.5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 truncate text-sm text-ink">
                {r.href ? (
                  <Link href={r.href} className="hover:underline hover:underline-offset-4">
                    {r.label}
                  </Link>
                ) : (
                  r.label
                )}
                {r.note ? <span className="meta ml-2 normal-case">{r.note}</span> : null}
              </span>
              <span className="shrink-0 font-mono text-xs tabular text-ink">
                {formatNumber(r.value)}
                <span className="sr-only"> {unit}</span>
                <span className="ml-2 inline-block w-9 text-right text-muted">{share}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-[3px] bg-paper-2" aria-hidden>
              <div className="h-full bg-ink" style={{ width: `${(r.value / max) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
