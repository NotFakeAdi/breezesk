import type { ReactNode } from "react";

export type Stat = { label: string; value: ReactNode; tone?: "pnl" | "neutral"; sub?: ReactNode };

/**
 * A row of labelled figures (win rate, profit factor, expectancy…), hairline
 * dividers between them, wrapping into a 2-column grid on phones.
 */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px bg-rule-soft sm:grid-cols-3 lg:grid-cols-6">
      {stats.map((s, i) => (
        <div key={i} className="bg-paper p-4">
          <dt className="label text-muted">{s.label}</dt>
          <dd className="meta tabular mt-2 text-xl text-ink normal-case tracking-normal">{s.value}</dd>
          {s.sub ? <dd className="meta mt-1 text-muted normal-case tracking-normal">{s.sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
