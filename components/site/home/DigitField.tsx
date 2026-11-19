/**
 * Decorative background for the homepage hero: the digits of the golden
 * ratio (φ = 1.6180339887…, a fixture of Fibonacci-based market analysis)
 * set in monospace and shaped into three wind-like bands that sweep across
 * the page, thickest at the edges. Generated once per server instance; purely
 * decorative (aria-hidden), so it costs no JavaScript.
 */

const COLS = 210;
const ROWS = 52;

function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** The first `count` decimal digits of φ, via an integer square root of 5. */
export function goldenDigits(count: number): string {
  const scale = 10n ** BigInt(count);
  const phi = (scale + isqrt(5n * scale * scale)) / 2n;
  return phi.toString().slice(0, count);
}

type Band = { center: (x: number) => number; width: (x: number) => number };

const BANDS: Band[] = [
  {
    center: (x) => 0.22 + 0.16 * Math.sin(Math.PI * 2 * (x * 0.85) + 0.5),
    width: (x) => 0.03 + 0.085 * Math.abs(x - 0.5) * 2,
  },
  {
    center: (x) => 0.56 + 0.14 * Math.sin(Math.PI * 2 * (x * 0.85) + 2.6),
    width: (x) => 0.025 + 0.11 * Math.abs(x - 0.5) * 2,
  },
  {
    center: (x) => 0.9 + 0.07 * Math.sin(Math.PI * 2 * (x * 1.2) + 1.1),
    width: (x) => 0.015 + 0.05 * Math.abs(x - 0.5) * 2,
  },
];

function buildField(): string {
  const digits = goldenDigits(1200);
  let n = 0;
  const lines: string[] = [];
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    const y = (r + 0.5) / ROWS;
    for (let c = 0; c < COLS; c++) {
      const x = (c + 0.5) / COLS;
      let inside = 0;
      for (const band of BANDS) {
        const d = Math.abs(y - band.center(x)) / band.width(x);
        if (d < 1) inside = Math.max(inside, 1 - d);
      }
      if (inside === 0) line += " ";
      else if (inside < 0.14) line += (r + c) % 3 === 0 ? "·" : " ";
      else {
        line += digits[n % digits.length];
        n++;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines.join("\n");
}

let field: string | null = null;

export function DigitField() {
  field ??= buildField();
  return (
    <pre aria-hidden className="digit-field">
      {field}
    </pre>
  );
}
