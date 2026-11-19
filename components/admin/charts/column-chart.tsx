"use client";

import { useState } from "react";
import { cn } from "../format";

/**
 * Small column chart for counts (e.g. articles published per week). Values
 * sit on the column caps; each column has a hover/focus tooltip; a visually
 * hidden table carries the same data.
 */
export function ColumnChart({
  columns,
  caption,
  unit,
}: {
  columns: { key: string; label: string; longLabel: string; value: number }[];
  caption: string;
  unit: [singular: string, plural: string];
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...columns.map((c) => c.value));
  const height = 140;
  const fmt = (v: number) => `${v} ${v === 1 ? unit[0] : unit[1]}`;

  return (
    <figure className="m-0">
      <div className="relative" aria-hidden>
        <div className="flex items-end gap-1 border-b border-ink" style={{ height }}>
          {columns.map((c, i) => {
            const h = c.value ? Math.max(4, (c.value / max) * (height - 22)) : 0;
            return (
              <div
                key={c.key}
                className="group relative flex h-full flex-1 flex-col items-center justify-end"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
              >
                {c.value ? <span className="mb-1 font-mono text-[10px] tabular text-ink">{c.value}</span> : null}
                <span
                  className={cn("block w-full max-w-6 transition-colors", active === i ? "bg-accent" : "bg-ink")}
                  style={{ height: h }}
                />
                {active === i ? (
                  <span className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap border border-ink bg-paper px-2 py-1 text-xs shadow-[0_8px_24px_-12px_rgba(0,0,0,0.3)]">
                    <span className="font-medium tabular">{fmt(c.value)}</span>
                    <span className="meta ml-2 normal-case">{c.longLabel}</span>
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-1">
          {columns.map((c, i) => (
            <span
              key={c.key}
              className={cn(
                "flex-1 truncate text-center font-mono text-[10px] uppercase tracking-[0.04em] text-muted",
                // Thin the labels on narrow screens: every other one.
                i % 2 === 1 && i !== columns.length - 1 ? "max-sm:invisible" : "",
              )}
            >
              {c.label}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Count</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((c) => (
            <tr key={c.key}>
              <th scope="row">{c.longLabel}</th>
              <td>{fmt(c.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
