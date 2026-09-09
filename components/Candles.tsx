/**
 * Generated candlestick band.
 *
 * The series is produced by a seeded LCG rather than Math.random, so the
 * server and client render byte-identical markup — a random series would
 * hydrate mismatched every load.
 *
 * Drawn rather than shipped as an image: it stays crisp at any width and
 * follows the theme.
 */
function series(count: number, seed = 20260902) {
  let s = seed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  const out: { o: number; c: number; h: number; l: number }[] = [];
  let price = 50;
  for (let i = 0; i < count; i++) {
    const drift = Math.sin(i / 7) * 1.6;
    const o = price;
    const c = Math.max(8, Math.min(92, o + drift + (rnd() - 0.5) * 9));
    const h = Math.max(o, c) + rnd() * 5;
    const l = Math.min(o, c) - rnd() * 5;
    out.push({ o, c, h, l });
    price = c;
  }
  return out;
}

export default function Candles({
  count = 64,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  const data = series(count);
  const step = 100 / count;
  const bodyW = step * 0.52;

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      {data.map((d, i) => {
        const x = i * step + step / 2;
        const up = d.c >= d.o;
        const top = Math.min(d.o, d.c);
        const h = Math.max(0.6, Math.abs(d.c - d.o));
        return (
          <g key={i} className={up ? "text-fg" : "text-muted"}>
            <line
              x1={x}
              x2={x}
              y1={100 - d.h}
              y2={100 - d.l}
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              x={x - bodyW / 2}
              y={100 - top - h}
              width={bodyW}
              height={h}
              fill={up ? "none" : "currentColor"}
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
    </svg>
  );
}
