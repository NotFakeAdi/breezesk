import { parseChartCsv } from "@/lib/content/chart";

/**
 * Server-rendered SVG chart from CSV stored in the article. No client
 * JavaScript; an accessible data table is included for screen readers.
 */
export function DataChart({ kind, title, csv, yLabel }: { kind: "line" | "bar"; title: string; csv: string; yLabel: string }) {
  const data = parseChartCsv(csv);
  if (!data) return null;
  const { labels, series } = data;

  const W = 800;
  const H = 380;
  const pad = { top: 24, right: 20, bottom: 44, left: 56 };
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;

  const values = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  let min = Math.min(...values, kind === "bar" ? 0 : Infinity);
  let max = Math.max(...values, kind === "bar" ? 0 : -Infinity);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= kind === "bar" ? 0 : span * 0.06;
  max += span * 0.06;

  const ticks = niceTicks(min, max, 5);
  const y = (v: number) => pad.top + ih - ((v - min) / (max - min)) * ih;
  const x = (i: number) => pad.left + (labels.length === 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const band = iw / labels.length;
  const colors = ["var(--ink)", "var(--accent)", "var(--muted)", "#8a8780"];
  const labelEvery = Math.max(1, Math.ceil(labels.length / 8));

  return (
    <div className="w-full">
      {title ? <p className="label mb-3 text-ink">{title}</p> : null}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title || "Chart"} style={{ fontFamily: "var(--font-mono)" }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--rule-soft)" strokeWidth="1" />
            <text x={pad.left - 10} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="var(--muted)">
              {formatTick(t)}
            </text>
          </g>
        ))}
        <line x1={pad.left} x2={W - pad.right} y1={pad.top + ih} y2={pad.top + ih} stroke="var(--ink)" strokeWidth="1" />
        {labels.map((l, i) =>
          i % labelEvery === 0 ? (
            <text
              key={i}
              x={kind === "bar" ? pad.left + band * i + band / 2 : x(i)}
              y={H - pad.bottom + 20}
              textAnchor="middle"
              fontSize="11"
              fill="var(--muted)"
            >
              {l.length > 12 ? `${l.slice(0, 11)}…` : l}
            </text>
          ) : null,
        )}
        {yLabel ? (
          <text x={14} y={pad.top + ih / 2} transform={`rotate(-90 14 ${pad.top + ih / 2})`} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {yLabel}
          </text>
        ) : null}

        {kind === "line"
          ? series.map((s, si) => {
              const pts = s.values.map((v, i) => (v === null ? null : `${x(i)},${y(v)}`)).filter(Boolean);
              return (
                <polyline key={s.name} points={pts.join(" ")} fill="none" stroke={colors[si % colors.length]} strokeWidth={si === 0 ? 2 : 1.5} strokeLinejoin="round" strokeLinecap="round" />
              );
            })
          : series.map((s, si) => {
              const bw = (band * 0.7) / series.length;
              return s.values.map((v, i) =>
                v === null ? null : (
                  <rect
                    key={`${s.name}-${i}`}
                    x={pad.left + band * i + band * 0.15 + bw * si}
                    y={Math.min(y(v), y(Math.max(min, 0)))}
                    width={Math.max(1, bw - 2)}
                    height={Math.abs(y(Math.max(min, 0)) - y(v))}
                    fill={colors[si % colors.length]}
                  />
                ),
              );
            })}
      </svg>
      {series.length > 1 ? (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
          {series.map((s, si) => (
            <li key={s.name} className="meta flex items-center gap-2">
              <span aria-hidden className="inline-block h-[2px] w-4" style={{ background: colors[si % colors.length] }} />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="sr-only">
      <table>
        <caption>{title || "Chart data"}</caption>
        <thead>
          <tr>
            <th scope="col">Label</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={i}>
              <th scope="row">{l}</th>
              {series.map((s) => (
                <td key={s.name}>{s.values[i] ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function niceTicks(min: number, max: number, count: number): number[] {
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

function formatTick(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e4) return `${(v / 1e3).toFixed(0)}k`;
  return Number.isInteger(v) ? v.toLocaleString("en-GB") : v.toLocaleString("en-GB", { maximumFractionDigits: 2 });
}
