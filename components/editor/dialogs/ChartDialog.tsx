"use client";

import { useId, useState } from "react";
import { Button, cx, Dialog, Field, Input, Textarea } from "@/components/admin/ui";
import { DataChart } from "@/components/content/DataChart";
import { parseChartCsv } from "@/lib/content/chart";
import type { ChartAttrs } from "@/lib/content/types";
import { useInitialFocus } from "../lib/use-initial-focus";

export const SAMPLE_CHART: ChartAttrs = {
  kind: "line",
  title: "",
  data: "Month,Revenue,Costs\nJan,120,90\nFeb,135,96\nMar,128,101\nApr,160,104\nMay,172,110",
  yLabel: "",
  caption: "",
};

const MAX_ROWS = 500;
const MAX_SERIES = 4;

/** Describes what the CSV will plot, or why it can't be plotted. */
export function describeCsv(csv: string): { ok: boolean; message: string } {
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return { ok: false, message: "Add a header row and at least one data row." };
  const data = parseChartCsv(csv, MAX_ROWS);
  if (!data) return { ok: false, message: "No numeric values found. Columns after the first must contain numbers." };
  const headerCols = lines[0].split(/[,;\t]/).length - 1;
  const rows = data.labels.length;
  const empties = data.series.reduce((n, s) => n + s.values.filter((v) => v === null).length, 0);
  const notes = [
    `${rows} ${rows === 1 ? "row" : "rows"} · ${data.series.length} ${data.series.length === 1 ? "series" : "series"}`,
    headerCols > MAX_SERIES ? `only the first ${MAX_SERIES} series are plotted` : null,
    lines.length - 1 > MAX_ROWS ? `only the first ${MAX_ROWS} rows are used` : null,
    empties ? `${empties} empty or non-numeric ${empties === 1 ? "cell" : "cells"} skipped` : null,
  ].filter(Boolean);
  return { ok: true, message: notes.join(" — ") };
}

/** Create or edit a data chart from CSV, with live validation and preview. */
export function ChartDialog({
  initial,
  onClose,
  onSubmit,
}: {
  initial?: ChartAttrs | null;
  onClose: () => void;
  onSubmit: (attrs: ChartAttrs) => void;
}) {
  const id = useId();
  const titleRef = useInitialFocus<HTMLInputElement>();
  const [attrs, setAttrs] = useState<ChartAttrs>(() => ({ ...SAMPLE_CHART, ...(initial ?? {}) }));
  const check = describeCsv(attrs.data);
  const set = (patch: Partial<ChartAttrs>) => setAttrs((a) => ({ ...a, ...patch }));

  function submit() {
    if (!check.ok) return;
    onSubmit({ ...attrs, title: attrs.title.trim(), yLabel: attrs.yLabel.trim(), caption: attrs.caption.trim() });
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? "Edit chart" : "Insert data chart"}
      description="Paste CSV: the first row names the columns, the first column holds labels, the rest are numbers."
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!check.ok}>
            {initial ? "Save chart" : "Insert chart"}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <Field label="Title" htmlFor={`${id}-title`}>
            <Input id={`${id}-title`} ref={titleRef} value={attrs.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <div className="space-y-1.5">
            <span className="label text-ink">Chart type</span>
            <div role="radiogroup" aria-label="Chart type" className="flex">
              {(["line", "bar"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={attrs.kind === kind}
                  onClick={() => set({ kind })}
                  className={cx(
                    "h-9 flex-1 border font-sans text-sm capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    attrs.kind === kind ? "border-ink bg-ink text-paper" : "border-rule-soft text-ink hover:border-ink",
                  )}
                >
                  {kind}
                </button>
              ))}
            </div>
          </div>
          <Field
            label="Data (CSV)"
            htmlFor={`${id}-data`}
            error={check.ok ? null : check.message}
            hint={check.ok ? check.message : undefined}
          >
            <Textarea
              id={`${id}-data`}
              value={attrs.data}
              rows={9}
              maxLength={20000}
              spellCheck={false}
              aria-invalid={!check.ok || undefined}
              className="font-mono text-xs leading-relaxed"
              onChange={(e) => set({ data: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Y-axis label" htmlFor={`${id}-y`}>
              <Input id={`${id}-y`} value={attrs.yLabel} maxLength={60} onChange={(e) => set({ yLabel: e.target.value })} />
            </Field>
            <Field label="Caption" htmlFor={`${id}-caption`}>
              <Input id={`${id}-caption`} value={attrs.caption} maxLength={1000} onChange={(e) => set({ caption: e.target.value })} />
            </Field>
          </div>
        </div>
        <div>
          <p className="label mb-3 text-muted">Preview</p>
          <div className="border border-rule-soft p-4">
            {check.ok ? (
              <DataChart kind={attrs.kind} title={attrs.title} csv={attrs.data} yLabel={attrs.yLabel} />
            ) : (
              <p className="py-16 text-center text-sm text-muted">The preview appears once the data is valid.</p>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
