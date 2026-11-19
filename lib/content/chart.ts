/** CSV parsing for the `chart` block. Client- and server-safe. */

export type ChartData = { labels: string[]; series: { name: string; values: (number | null)[] }[] };

function splitRow(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if ((ch === "," || ch === "\t" || ch === ";") && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/**
 * First row = header (first cell names the label column). Each following row:
 * label, value, value… Returns null if there is nothing plottable.
 */
export function parseChartCsv(csv: string, maxRows = 500): ChartData | null {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, maxRows + 1);
  if (lines.length < 2) return null;
  const header = splitRow(lines[0]);
  if (header.length < 2) return null;
  const names = header.slice(1, 5).map((n, i) => n || `Series ${i + 1}`);
  const labels: string[] = [];
  const series = names.map((name) => ({ name, values: [] as (number | null)[] }));
  for (const line of lines.slice(1)) {
    const cells = splitRow(line);
    labels.push(cells[0] ?? "");
    series.forEach((s, i) => {
      const n = Number((cells[i + 1] ?? "").replace(/[,\s%$]/g, ""));
      s.values.push(cells[i + 1] !== undefined && cells[i + 1] !== "" && Number.isFinite(n) ? n : null);
    });
  }
  if (!series.some((s) => s.values.some((v) => v !== null))) return null;
  return { labels, series };
}
