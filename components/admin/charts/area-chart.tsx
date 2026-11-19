"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { compactNumber, dayLabel, formatNumber, weekdayDayLabel } from "../format";

/**
 * Daily views as a single-series area chart, hand-built in SVG.
 * Hairline grid, 2px ink line, 7% wash, crosshair + tooltip on hover and
 * on keyboard focus (arrow keys), and a visually hidden data table.
 */

type Point = { day: string; views: number };

function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 100) / 100);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

export function AreaChart({ points, metric = "page views", caption }: { points: Point[]; metric?: string; caption: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 260;
  const m = { top: 16, right: 12, bottom: 28, left: 44 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const n = points.length;

  const { ticks, top } = useMemo(() => {
    const max = Math.max(0, ...points.map((p) => p.views));
    const t = niceTicks(max);
    return { ticks: t, top: t[t.length - 1] || 1 };
  }, [points]);

  const x = (i: number) => m.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => m.top + (1 - v / top) * plotH;

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.views).toFixed(1)}`).join(" ");
  const area = n ? `${line} L${x(n - 1).toFixed(1)},${m.top + plotH} L${x(0).toFixed(1)},${m.top + plotH} Z` : "";

  const labelCount = width < 480 ? 3 : n > 60 ? 6 : 5;
  const xLabels = useMemo(() => {
    if (n <= 1) return n ? [0] : [];
    const out = new Set<number>();
    for (let k = 0; k < labelCount; k++) out.add(Math.round((k / (labelCount - 1)) * (n - 1)));
    return [...out];
  }, [n, labelCount]);
  const spansYears = n > 1 && points[0].day.slice(0, 4) !== points[n - 1].day.slice(0, 4);

  function indexFromPointer(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(n - 1, Math.round(rel * (n - 1))));
  }

  function onKey(e: KeyboardEvent) {
    if (!n) return;
    const cur = active ?? n - 1;
    const next =
      e.key === "ArrowRight" ? Math.min(n - 1, cur + 1)
      : e.key === "ArrowLeft" ? Math.max(0, cur - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? n - 1
      : e.key === "Escape" ? null
      : undefined;
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  }

  const activePoint = active !== null ? points[active] : null;
  const tipLeft = active !== null ? x(active) : 0;
  const tipOnLeft = tipLeft > width * 0.6;
  const peakIndex = points.reduce((best, p, i) => (p.views > points[best].views ? i : best), 0);

  return (
    <figure className="m-0">
      <div
        ref={wrapRef}
        className="relative focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        tabIndex={0}
        role="group"
        aria-roledescription="chart"
        aria-label={`${caption}. Use the left and right arrow keys to read daily values.`}
        onKeyDown={onKey}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => setActive(null)}
      >
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={width - m.right} y1={y(t) + 0.5} y2={y(t) + 0.5} className={t === 0 ? "stroke-ink" : "stroke-rule-soft"} strokeWidth={1} />
              <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[10px] tabular">
                {compactNumber(t)}
              </text>
            </g>
          ))}
          {xLabels.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={height - 8}
              textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
              className="fill-muted font-mono text-[10px] uppercase tracking-[0.04em]"
            >
              {dayLabel(points[i].day, spansYears && (i === 0 || i === n - 1))}
            </text>
          ))}
          {n ? (
            <>
              <path d={area} className="fill-ink" fillOpacity={0.07} />
              <path d={line} fill="none" className="stroke-ink" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {/* Direct label on the peak only. */}
              {points[peakIndex].views > 0 && active === null ? (
                <g>
                  <circle cx={x(peakIndex)} cy={y(points[peakIndex].views)} r={4} className="fill-ink stroke-paper" strokeWidth={2} />
                  <text
                    x={x(peakIndex)}
                    y={y(points[peakIndex].views) - 10}
                    textAnchor={peakIndex < n * 0.1 ? "start" : peakIndex > n * 0.9 ? "end" : "middle"}
                    className="fill-ink font-mono text-[10px] tabular"
                  >
                    Peak {formatNumber(points[peakIndex].views)}
                  </text>
                </g>
              ) : null}
              <circle cx={x(n - 1)} cy={y(points[n - 1].views)} r={4} className="fill-accent stroke-paper" strokeWidth={2} />
            </>
          ) : null}
          {activePoint ? (
            <g>
              <line x1={tipLeft} x2={tipLeft} y1={m.top} y2={m.top + plotH} className="stroke-ink" strokeWidth={1} />
              <circle cx={tipLeft} cy={y(activePoint.views)} r={4.5} className="fill-ink stroke-paper" strokeWidth={2} />
            </g>
          ) : null}
          <rect
            x={m.left}
            y={m.top}
            width={Math.max(0, plotW)}
            height={plotH}
            fill="transparent"
            onPointerMove={(e) => n && setActive(indexFromPointer(e))}
            onPointerDown={(e) => n && setActive(indexFromPointer(e))}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
        {activePoint ? (
          <div
            className="pointer-events-none absolute top-2 border border-ink bg-paper px-3 py-2 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.3)]"
            style={tipOnLeft ? { right: width - tipLeft + 10 } : { left: tipLeft + 10 }}
          >
            <p className="font-serif text-xl leading-none tabular">{formatNumber(activePoint.views)}</p>
            <p className="meta mt-1 whitespace-nowrap">
              {metric} · {weekdayDayLabel(activePoint.day)}
            </p>
          </div>
        ) : null}
        <p className="sr-only" aria-live="polite">
          {activePoint ? `${weekdayDayLabel(activePoint.day)}: ${formatNumber(activePoint.views)} ${metric}` : ""}
        </p>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Day (UTC)</th>
            <th scope="col">{metric}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <th scope="row">{weekdayDayLabel(p.day)}</th>
              <td>{formatNumber(p.views)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
