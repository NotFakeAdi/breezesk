/**
 * Abstract images for the sample articles, drawn as SVG and rasterised by the
 * seed script with sharp. Each one is generated once and reused across
 * articles. Colours follow the site palette: warm paper, ink and royal blue.
 * Pure functions only (no database access), so they are easy to preview.
 */

const PAPER = "#f6f5f0";
const PAPER_2 = "#ebe9e1";
const RULE = "#d6d3c9";
const INK = "#111110";
const BLUE = "#1F45F0";
const SKY = "#5FB8FF";
const ICE = "#9FD4FF";
const GREY = "#bdbab0";

type Rng = () => number;

/** Small seeded PRNG (mulberry32) so the images look the same on every run. */
function rng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const n1 = (v: number) => v.toFixed(1);
const pts = (list: [number, number][]) => list.map(([x, y]) => `${n1(x)},${n1(y)}`).join(" ");
const bg = (fill: string) => `<rect width="100%" height="100%" fill="${fill}"/>`;

function mix(a: string, b: string, k: number): string {
  const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

function hRules(W: number, H: number, count: number, from = 0.1, to = 0.9): string {
  return Array.from({ length: count }, (_, i) => {
    const y = H * (from + ((to - from) * i) / (count - 1));
    return `<line x1="0" x2="${W}" y1="${n1(y)}" y2="${n1(y)}" stroke="${RULE}" stroke-width="2"/>`;
  }).join("");
}

function scaleY(values: number[], H: number, top = 0.14, bottom = 0.86) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return (v: number) => H * bottom - ((v - min) / (max - min || 1)) * H * (bottom - top);
}

function randomWalk(r: Rng, n: number, drift: number, vol: number): number[] {
  const out = [0];
  for (let i = 1; i < n; i++) out.push(out[i - 1] + drift + (r() - 0.5) * vol + Math.sin(i / 17) * vol * 0.15);
  return out;
}

function movingAverage(values: number[], period: number): number[] {
  return values.map((_, i) => {
    const from = Math.max(0, i - period + 1);
    const slice = values.slice(from, i + 1);
    return slice.reduce((s, v) => s + v, 0) / slice.length;
  });
}

/* ------------------------------ drawings -------------------------------- */

function candles(W: number, H: number, r: Rng): string {
  const n = 60;
  const left = 140;
  const step = (W - 2 * left) / n;
  const bars: { o: number; c: number; hi: number; lo: number }[] = [];
  let price = 0;
  for (let i = 0; i < n; i++) {
    const o = price;
    const c = o + (r() - 0.44) * 1.1 + Math.sin(i / 6) * 0.35;
    bars.push({ o, c, hi: Math.max(o, c) + r() * 0.6, lo: Math.min(o, c) - r() * 0.6 });
    price = c;
  }
  const y = scaleY(bars.flatMap((b) => [b.hi, b.lo]), H);
  const prior = Math.max(...bars.slice(n - 14, n - 4).map((b) => b.hi));
  const body = bars
    .map((b, i) => {
      const x = left + step * (i + 0.5);
      const up = b.c >= b.o;
      const top = y(Math.max(b.o, b.c));
      const h = Math.max(5, Math.abs(y(b.o) - y(b.c)));
      return `<line x1="${n1(x)}" x2="${n1(x)}" y1="${n1(y(b.hi))}" y2="${n1(y(b.lo))}" stroke="${INK}" stroke-width="3"/><rect x="${n1(x - step * 0.28)}" y="${n1(top)}" width="${n1(step * 0.56)}" height="${n1(h)}" fill="${up ? BLUE : INK}"/>`;
    })
    .join("");
  return `${bg(PAPER)}${hRules(W, H, 8)}<line x1="0" x2="${W}" y1="${n1(y(prior))}" y2="${n1(y(prior))}" stroke="${BLUE}" stroke-width="4" stroke-dasharray="22 16"/>${body}`;
}

function trend(W: number, H: number, r: Rng): string {
  const values = randomWalk(r, 260, 0.12, 2.4);
  const ma = movingAverage(values, 40);
  const y = scaleY(values, H, 0.12, 0.84);
  const x = (i: number) => 100 + ((W - 200) * i) / (values.length - 1);
  const line = values.map((v, i) => [x(i), y(v)] as [number, number]);
  const area = `<polygon points="${pts([[x(0), H], ...line, [x(values.length - 1), H]])}" fill="${ICE}" fill-opacity="0.35"/>`;
  return `${bg(PAPER)}${hRules(W, H, 7)}${area}<polyline points="${pts(line)}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><polyline points="${pts(ma.map((v, i) => [x(i), y(v)]))}" fill="none" stroke="${BLUE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function depth(W: number, H: number, r: Rng): string {
  const mid = W / 2;
  const base = H * 0.86;
  const levels = 30;
  const step = (mid - 160) / levels;
  const sizes = (): number[] => {
    let cum = 0;
    return Array.from({ length: levels }, (_, i) => (cum += 6 + r() * 14 + (r() > 0.9 ? 40 : 0) + i * 0.8));
  };
  const bidSizes = sizes();
  const askSizes = sizes();
  const scale = (H * 0.72) / Math.max(bidSizes[levels - 1], askSizes[levels - 1]);
  const side = (dir: -1 | 1, cum: number[]) => {
    let x = mid + dir * 36;
    const path: [number, number][] = [[x, base]];
    for (const c of cum) {
      path.push([x, base - c * scale]);
      x += dir * step;
      path.push([x, base - c * scale]);
    }
    path.push([x, base]);
    return path;
  };
  const bids = side(-1, bidSizes);
  const asks = side(1, askSizes);
  return `${bg(PAPER)}${hRules(W, H, 7, 0.1, 0.86)}<polygon points="${pts(bids)}" fill="${BLUE}" fill-opacity="0.9"/><polyline points="${pts(bids)}" fill="none" stroke="${BLUE}" stroke-width="4"/><polygon points="${pts(asks)}" fill="${INK}" fill-opacity="0.88"/><line x1="${mid}" x2="${mid}" y1="${H * 0.08}" y2="${base}" stroke="${INK}" stroke-width="3" stroke-dasharray="10 12"/><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="${INK}" stroke-width="4"/>`;
}

function rings(W: number, H: number): string {
  const cx = W * 0.56;
  const cy = H * 0.46;
  const out = Array.from({ length: 46 }, (_, i) => {
    const blue = i === 17;
    return `<circle cx="${cx}" cy="${cy}" r="${30 + i * 26}" fill="none" stroke="${blue ? BLUE : PAPER}" stroke-opacity="${blue ? 1 : n1(Math.max(0.12, 0.95 - i * 0.019))}" stroke-width="${blue ? 9 : 2.5}"/>`;
  });
  return `${bg(INK)}${out.join("")}`;
}

function flow(W: number, H: number, r: Rng): string {
  const colours = [ICE, SKY, PAPER];
  const lines = Array.from({ length: 72 }, (_, i) => {
    const y0 = -260 + (i * (H + 520)) / 72;
    const c1 = y0 - 240 * Math.sin(i / 7);
    const c2 = y0 + 280 * Math.cos(i / 9);
    const y1 = y0 + (r() - 0.5) * 220 + 120;
    return `<path d="M -60 ${n1(y0)} C ${n1(W * 0.3)} ${n1(c1)} ${n1(W * 0.62)} ${n1(c2)} ${W + 60} ${n1(y1)}" fill="none" stroke="${colours[i % 3]}" stroke-opacity="${n1(0.25 + r() * 0.5)}" stroke-width="${n1(2 + r() * 3)}"/>`;
  });
  return `${bg(BLUE)}${lines.join("")}`;
}

function dots(W: number, H: number): string {
  const gap = 64;
  const out: string[] = [];
  for (let y = 90; y < H - 60; y += gap) {
    for (let x = 90; x < W - 60; x += gap) {
      const band = Math.abs(x / W - (y / H) * 0.85 - 0.08) < 0.09;
      const rad = 8 + 10 * (0.5 + 0.5 * Math.sin(x * 0.006 + y * 0.004));
      out.push(`<circle cx="${x}" cy="${y}" r="${n1(rad)}" fill="${band ? BLUE : INK}"/>`);
    }
  }
  return `${bg(PAPER)}${out.join("")}`;
}

function spiral(W: number, H: number): string {
  const phi = (1 + Math.sqrt(5)) / 2;
  let h = H * 0.76;
  let w = h * phi;
  let x = (W - w) / 2;
  let y = (H - h) / 2;
  const squares: string[] = [];
  let arc = "";
  const fills: Record<number, string> = { 2: BLUE, 5: ICE };
  for (let i = 0; i < 11; i++) {
    const dir = i % 4;
    let sx: number, sy: number, s: number, start: [number, number], end: [number, number];
    if (dir === 0) {
      s = h; sx = x; sy = y;
      start = [sx, sy + s]; end = [sx + s, sy];
      x += s; w -= s;
    } else if (dir === 1) {
      s = w; sx = x; sy = y;
      start = [sx, sy]; end = [sx + s, sy + s];
      y += s; h -= s;
    } else if (dir === 2) {
      s = h; sx = x + w - s; sy = y;
      start = [sx + s, sy]; end = [sx, sy + s];
      w -= s;
    } else {
      s = w; sx = x; sy = y + h - s;
      start = [sx + s, sy + s]; end = [sx, sy];
      h -= s;
    }
    squares.push(`<rect x="${n1(sx)}" y="${n1(sy)}" width="${n1(s)}" height="${n1(s)}" fill="${fills[i] ?? "none"}" stroke="${INK}" stroke-width="3"/>`);
    arc += `${i === 0 ? `M ${n1(start[0])} ${n1(start[1])} ` : ""}A ${n1(s)} ${n1(s)} 0 0 1 ${n1(end[0])} ${n1(end[1])} `;
  }
  return `${bg(PAPER)}${squares.join("")}<path d="${arc}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
}

function histogram(W: number, H: number, r: Rng): string {
  const bins = 41;
  const left = 160;
  const bw = (W - 2 * left) / bins;
  const base = H * 0.84;
  const fat = (z: number) => 1 / (1 + (z * z) / 3) ** 2;
  const normal = (z: number) => Math.exp((-z * z) / 2);
  const out: string[] = [];
  const curve: [number, number][] = [];
  for (let i = 0; i < bins; i++) {
    const z = ((i - (bins - 1) / 2) / ((bins - 1) / 2)) * 5;
    const v = fat(z) * (0.92 + r() * 0.16);
    const bh = v * H * 0.66;
    out.push(`<rect x="${n1(left + i * bw + 3)}" y="${n1(base - bh)}" width="${n1(bw - 6)}" height="${n1(bh)}" fill="${Math.abs(z) > 2 ? BLUE : INK}"/>`);
    curve.push([left + (i + 0.5) * bw, base - normal(z) * H * 0.66]);
  }
  return `${bg(PAPER)}${hRules(W, H, 6, 0.14, 0.84)}${out.join("")}<polyline points="${pts(curve)}" fill="none" stroke="${SKY}" stroke-width="6" stroke-dasharray="16 12"/><line x1="${left - 40}" x2="${W - left + 40}" y1="${base}" y2="${base}" stroke="${INK}" stroke-width="4"/>`;
}

function contours(W: number, H: number): string {
  const field = (x: number, y: number) =>
    Math.exp(-(((x - W * 0.34) ** 2) + ((y - H * 0.42) ** 2)) / (2 * 330 ** 2)) +
    0.82 * Math.exp(-(((x - W * 0.7) ** 2) + ((y - H * 0.6) ** 2)) / (2 * 260 ** 2)) +
    0.07 * Math.sin(x / 97) * Math.cos(y / 131) +
    0.05 * Math.sin((x + y) / 61);
  const cw = 15;
  const nx = Math.ceil(W / cw);
  const ny = Math.ceil(H / cw);
  const z: number[][] = [];
  for (let j = 0; j <= ny; j++) {
    z.push([]);
    for (let i = 0; i <= nx; i++) z[j].push(field(i * cw, j * cw));
  }
  // Marching squares: edges are 0 top, 1 right, 2 bottom, 3 left. Corner bits tl=8, tr=4, br=2, bl=1.
  const cases: Record<number, [number, number][]> = {
    1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[0, 1]], 5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 0]],
    8: [[3, 0]], 9: [[0, 2]], 10: [[3, 0], [2, 1]], 11: [[0, 1]], 12: [[3, 1]], 13: [[2, 1]], 14: [[3, 2]],
  };
  const paths: string[] = [];
  let k = 0;
  for (let level = 0.06; level < 1.05; level += 0.07, k++) {
    let d = "";
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = z[j][i], b = z[j][i + 1], c = z[j + 1][i + 1], e = z[j + 1][i];
        const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (e > level ? 1 : 0);
        const segs = cases[idx];
        if (!segs) continue;
        const x0 = i * cw, y0 = j * cw;
        const edge = (n: number): [number, number] =>
          n === 0 ? [x0 + (cw * (level - a)) / (b - a), y0]
          : n === 1 ? [x0 + cw, y0 + (cw * (level - b)) / (c - b)]
          : n === 2 ? [x0 + (cw * (level - e)) / (c - e), y0 + cw]
          : [x0, y0 + (cw * (level - a)) / (e - a)];
        for (const [from, to] of segs) {
          const p = edge(from), q = edge(to);
          d += `M${n1(p[0])} ${n1(p[1])}L${n1(q[0])} ${n1(q[1])}`;
        }
      }
    }
    if (d) paths.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${k % 4 === 3 ? 4 : 2}" stroke-linecap="round"/>`);
  }
  const route = `M ${W * 0.12} ${H * 0.82} C ${W * 0.2} ${H * 0.55}, ${W * 0.42} ${H * 0.72}, ${W * 0.52} ${H * 0.5} S ${W * 0.62} ${H * 0.16}, ${W * 0.82} ${H * 0.28} S ${W * 0.9} ${H * 0.86}, ${W * 0.6} ${H * 0.9} S ${W * 0.2} ${H * 0.95}, ${W * 0.12} ${H * 0.82}`;
  return `${bg(PAPER)}${paths.join("")}<path d="${route}" fill="none" stroke="${BLUE}" stroke-width="8" stroke-dasharray="24 18" stroke-linecap="round"/><circle cx="${W * 0.12}" cy="${H * 0.82}" r="20" fill="${BLUE}"/>`;
}

function notebook(W: number, H: number, r: Rng): string {
  const grid: string[] = [];
  for (let x = 0; x <= W; x += 50) grid.push(`<line x1="${x}" x2="${x}" y1="0" y2="${H}" stroke="${ICE}" stroke-width="1.5"/>`);
  for (let y = 0; y <= H; y += 50) grid.push(`<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${ICE}" stroke-width="1.5"/>`);
  const strokes: string[] = [];
  for (let row = 0; row < 14; row++) {
    if (row === 4 || row === 9) continue;
    const y = 300 + row * 100;
    const len = row === 0 ? 620 : 380 + r() * 900;
    const line: [number, number][] = [];
    for (let x = 260; x < 260 + len; x += 24) line.push([x, y + Math.sin(x / 13 + row) * 5 + (r() - 0.5) * 6]);
    strokes.push(`<polyline points="${pts(line)}" fill="none" stroke="${INK}" stroke-width="${row === 0 ? 10 : 5}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  return `${bg(PAPER)}${grid.join("")}<line x1="200" x2="200" y1="0" y2="${H}" stroke="${BLUE}" stroke-width="4"/>${strokes.join("")}<rect x="${W - 560}" y="${H - 520}" width="400" height="300" fill="none" stroke="${BLUE}" stroke-width="6"/><circle cx="${W - 500}" cy="${H - 460}" r="26" fill="${BLUE}"/>`;
}

function funding(W: number, H: number, r: Rng): string {
  const n = 90;
  const left = 120;
  const bw = (W - 2 * left) / n;
  const zero = H * 0.56;
  const bars = Array.from({ length: n }, (_, i) => {
    const v = 0.55 * Math.sin(i / 9) + 0.3 * Math.sin(i / 3.7 + 1) + (r() - 0.5) * 0.3 + 0.12;
    const h = Math.abs(v) * H * 0.3;
    return `<rect x="${n1(left + i * bw + 2)}" y="${n1(v > 0 ? zero - h : zero)}" width="${n1(bw - 4)}" height="${n1(h)}" fill="${v > 0 ? BLUE : INK}"/>`;
  });
  return `${bg(PAPER)}${hRules(W, H, 7)}${bars.join("")}<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="${INK}" stroke-width="4"/>`;
}

function phases(W: number, H: number): string {
  const cols = 6;
  const rows = 5;
  const cell = Math.min((W - 200) / cols, (H - 200) / rows);
  const r = cell * 0.36;
  const ox = (W - cell * cols) / 2;
  const oy = (H - cell * rows) / 2;
  const out: string[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const cx = ox + cell * (i % cols) + cell / 2;
    const cy = oy + cell * Math.floor(i / cols) + cell / 2;
    const k = i / (cols * rows - 1);
    out.push(
      `<clipPath id="m${i}"><circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}"/></clipPath>` +
        `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}" fill="${mix(INK, BLUE, k)}"/>` +
        `<circle cx="${n1(cx + 2 * r * k + 6)}" cy="${n1(cy)}" r="${n1(r)}" fill="${PAPER}" clip-path="url(#m${i})"/>` +
        `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r)}" fill="none" stroke="${INK}" stroke-width="3"/>`,
    );
  }
  return `${bg(PAPER)}${out.join("")}`;
}

function columns(W: number, H: number, r: Rng): string {
  const m = 120;
  const gutter = 50;
  const colW = (W - 2 * m - 2 * gutter) / 3;
  const out: string[] = [
    `<rect x="${m}" y="110" width="${W - 2 * m}" height="44" fill="${INK}"/>`,
    `<line x1="${m}" x2="${W - m}" y1="186" y2="186" stroke="${INK}" stroke-width="3"/>`,
    `<rect x="${m}" y="250" width="${(W - 2 * m) * 0.86}" height="64" fill="${INK}"/>`,
    `<rect x="${m}" y="340" width="${(W - 2 * m) * 0.58}" height="64" fill="${INK}"/>`,
    `<rect x="${m}" y="470" width="${colW * 2 + gutter}" height="520" fill="${BLUE}"/>`,
  ];
  for (let c = 0; c < 3; c++) {
    const x = m + c * (colW + gutter);
    let y = c === 2 ? 470 : 1040;
    while (y < H - 140) {
      if (c === 1 && y > 1300 && y < 1330) {
        out.push(`<rect x="${n1(x)}" y="${y}" width="${n1(colW)}" height="150" fill="${SKY}"/>`);
        y += 190;
        continue;
      }
      const end = r() < 0.12;
      out.push(`<rect x="${n1(x)}" y="${y}" width="${n1(end ? colW * (0.3 + r() * 0.4) : colW)}" height="14" fill="${GREY}"/>`);
      y += end ? 58 : 30;
    }
  }
  return `${bg(PAPER)}${out.join("")}`;
}

function cone(W: number, H: number, r: Rng): string {
  const split = Math.round(W * 0.55);
  const n = 140;
  const hist = randomWalk(r, n, 0.08, 2);
  const y = scaleY(hist, H, 0.3, 0.7);
  const x = (i: number) => 120 + ((split - 120) * i) / (n - 1);
  const last: [number, number] = [x(n - 1), y(hist[n - 1])];
  const band = (k: number, fill: string, opacity: number) => {
    const upper: [number, number][] = [];
    const lower: [number, number][] = [];
    for (let s = 0; s <= 40; s++) {
      const px = last[0] + ((W - 100 - last[0]) * s) / 40;
      const spread = k * 34 * Math.sqrt(s) - s * 2.2;
      upper.push([px, last[1] - spread - s * 2.2]);
      lower.push([px, last[1] + spread - s * 2.2]);
    }
    return `<polygon points="${pts([...upper, ...lower.reverse()])}" fill="${fill}" fill-opacity="${opacity}"/>`;
  };
  const median = `<line x1="${n1(last[0])}" y1="${n1(last[1])}" x2="${W - 100}" y2="${n1(last[1] - 88)}" stroke="${INK}" stroke-width="4" stroke-dasharray="14 12"/>`;
  return `${bg(PAPER)}${hRules(W, H, 7)}${band(3, ICE, 0.6)}${band(2, SKY, 0.65)}${band(1, BLUE, 0.85)}${median}<polyline points="${pts(hist.map((v, i) => [x(i), y(v)]))}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="${n1(last[0])}" cy="${n1(last[1])}" r="14" fill="${INK}"/>`;
}

function cycles(W: number, H: number): string {
  const waves = [
    { colour: INK, amp: 0.3, phase: 0, width: 7 },
    { colour: BLUE, amp: 0.26, phase: 0.45, width: 7 },
    { colour: SKY, amp: 0.21, phase: 0.95, width: 6 },
    { colour: ICE, amp: 0.17, phase: 1.5, width: 6 },
  ];
  const quarters = [1, 2, 3].map((q) => `<line x1="${(W * q) / 4}" x2="${(W * q) / 4}" y1="${H * 0.08}" y2="${H * 0.92}" stroke="${RULE}" stroke-width="3" stroke-dasharray="12 12"/>`);
  const lines = waves.map((w) => {
    const list: [number, number][] = [];
    for (let x = 0; x <= W; x += 12) list.push([x, H / 2 + Math.sin((x / W) * Math.PI * 8 + w.phase) * H * w.amp * (1 - (x / W) * 0.35)]);
    return `<polyline points="${pts(list)}" fill="none" stroke="${w.colour}" stroke-width="${w.width}" stroke-linecap="round"/>`;
  });
  return `${bg(PAPER)}${quarters.join("")}${lines.join("")}`;
}

function horizon(W: number, H: number): string {
  const stops = [ICE, SKY, BLUE, "#14298f", INK];
  const top = H * 0.5;
  const bands: string[] = [];
  const count = 16;
  let y = top;
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1);
    const seg = k * (stops.length - 1);
    const from = Math.min(stops.length - 2, Math.floor(seg));
    const h = ((H - top) / count) * (0.55 + k * 0.9);
    bands.push(`<rect x="0" y="${n1(y)}" width="${W}" height="${n1(h + 2)}" fill="${mix(stops[from], stops[from + 1], seg - from)}"/>`);
    y += h;
  }
  return `${bg(PAPER)}<rect x="0" y="${H * 0.36}" width="${W}" height="${H * 0.14}" fill="${PAPER_2}"/><circle cx="${W * 0.68}" cy="${top + 10}" r="120" fill="${PAPER}" stroke="${BLUE}" stroke-width="5"/>${bands.join("")}`;
}

/* ------------------------------- catalogue ------------------------------- */

type ImageSpec = {
  width: number;
  height: number;
  /** Describes what the picture shows (used as alt text everywhere). */
  alt: string;
  draw: (W: number, H: number, r: Rng) => string;
};

const LANDSCAPE = { width: 2400, height: 1600 };
const SQUARE = { width: 2000, height: 2000 };
const PORTRAIT = { width: 1600, height: 2000 };

export const DEMO_IMAGES = {
  candles: { ...LANDSCAPE, draw: candles, alt: "Candlestick chart drawn in black and royal blue on warm paper, with a dashed blue line marking a prior high." },
  trend: { ...LANDSCAPE, draw: trend, alt: "Line chart of a noisy, rising price series in black with a smoother, thicker blue moving average running through it." },
  depth: { ...LANDSCAPE, draw: depth, alt: "Order-book depth chart: a blue staircase of bids on the left and a black staircase of asks on the right, meeting at a narrow gap." },
  rings: { ...SQUARE, draw: rings, alt: "Thin concentric off-white rings on a black square, one ring picked out in royal blue." },
  flow: { ...LANDSCAPE, draw: flow, alt: "Dozens of flowing light-blue and off-white lines sweeping across a royal-blue field, like wind over water." },
  dots: { ...PORTRAIT, draw: dots, alt: "A grid of black dots of gently varying size on paper, crossed by a diagonal band of blue dots." },
  spiral: { ...LANDSCAPE, draw: spiral, alt: "Golden-ratio rectangles nested inside one another and traced by a black spiral, with one square filled royal blue." },
  histogram: { ...LANDSCAPE, draw: histogram, alt: "Histogram with a tall black peak in the middle and blue bars in both tails, under a dashed light-blue normal curve that falls away faster." },
  contours: { ...LANDSCAPE, draw: contours, alt: "Topographic contour lines around two low hills, with a dashed blue walking route looping between them." },
  notebook: { ...PORTRAIT, draw: notebook, alt: "A page of squared notebook paper with a blue margin line, short ink strokes standing in for handwriting and a small boxed note." },
  funding: { ...LANDSCAPE, draw: funding, alt: "Bar chart oscillating around a zero line, with blue bars above it and black bars below, rising and falling in waves." },
  phases: { ...SQUARE, draw: phases, alt: "Thirty circles in a grid, one for each night of a month, filling in from a thin black crescent to a full blue disc." },
  columns: { ...PORTRAIT, draw: columns, alt: "An abstract magazine page: a heavy black headline, three columns of grey text lines and a single royal-blue picture block." },
  cone: { ...LANDSCAPE, draw: cone, alt: "Fan chart: a black price line that opens into widening blue bands of possible outcomes to the right." },
  cycles: { ...LANDSCAPE, draw: cycles, alt: "Four wave lines in black and shades of blue, each slightly out of step with the others, between dashed quarter markers." },
  horizon: { ...LANDSCAPE, draw: horizon, alt: "Horizontal bands shading from pale blue to deep royal blue and black beneath a pale sun sitting on the horizon." },
} satisfies Record<string, ImageSpec>;

export type ImageKey = keyof typeof DEMO_IMAGES;

export const DEMO_IMAGE_KEYS = Object.keys(DEMO_IMAGES) as ImageKey[];

/** Returns the complete SVG document for one of the sample images. */
export function demoImageSvg(key: ImageKey): string {
  const spec: ImageSpec = DEMO_IMAGES[key];
  const seed = [...key].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}">${spec.draw(spec.width, spec.height, rng(seed))}</svg>`;
}
