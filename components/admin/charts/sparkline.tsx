import { dayLabel, formatNumber } from "../format";

/**
 * Minimal daily sparkline (no hooks: renders in Server Components).
 * Hairline baseline, 1.5px ink line, a 10% wash below it, and an end dot.
 */
export function Sparkline({
  points,
  height = 56,
  className,
  label,
}: {
  points: { day: string; views: number }[];
  height?: number;
  className?: string;
  /** Accessible summary; a sensible default is generated. */
  label?: string;
}) {
  const width = 300;
  const pad = 4;
  const max = Math.max(1, ...points.map((p) => p.views));
  const n = points.length;
  const x = (i: number) => (n <= 1 ? width / 2 : (i / (n - 1)) * width);
  const y = (v: number) => pad + (1 - v / max) * (height - pad * 2);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(p.views).toFixed(2)}`).join(" ");
  const area = n ? `${line} L${x(n - 1).toFixed(2)},${height} L${x(0).toFixed(2)},${height} Z` : "";
  const total = points.reduce((s, p) => s + p.views, 0);
  const peak = points.reduce((best, p) => (p.views > best.views ? p : best), points[0] ?? { day: "", views: 0 });
  const last = points[n - 1];
  const summary =
    label ??
    (n
      ? `Daily page views from ${dayLabel(points[0].day, true)} to ${dayLabel(last.day, true)}: ${formatNumber(total)} in total, peak ${formatNumber(peak.views)} on ${dayLabel(peak.day, true)}.`
      : "No data");

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={summary}
        className="block h-full w-full overflow-visible"
        style={{ height }}
      >
        <line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} className="stroke-rule-soft" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {n ? (
          <>
            <path d={area} className="fill-ink" fillOpacity={0.07} />
            <path
              d={line}
              fill="none"
              className="stroke-ink"
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </>
        ) : null}
      </svg>
      {last ? (
        // The end dot is drawn in HTML so it stays round when the SVG stretches.
        <div className="relative h-0" aria-hidden>
          <span
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-paper"
            style={{ left: "100%", top: -(height - y(last.views)) }}
          />
        </div>
      ) : null}
    </div>
  );
}
