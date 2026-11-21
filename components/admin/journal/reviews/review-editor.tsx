"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatNumber } from "@/components/admin/format";
import { Section } from "@/components/admin/section";
import { useToast } from "@/components/admin/toast";
import { Button, Field, Input, Select, Textarea } from "@/components/admin/ui";
import { saveReviewAction } from "@/lib/journal/actions/reviews";
import { PUBLICATIONS, type ReviewKind, type ReviewScope } from "@/lib/journal/constants";
import type { MonthlyReport, PeriodReport } from "@/lib/journal/reports";
import type { ReviewRow } from "@/lib/journal/server/reviews";

export function ReviewEditor({
  kind,
  scope,
  periodStart,
  report,
  review,
  sections,
}: {
  kind: ReviewKind;
  scope: ReviewScope;
  periodStart: string;
  report: PeriodReport | MonthlyReport;
  review: ReviewRow | null;
  sections: readonly (readonly [string, string])[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(review?.title ?? "");
  const [publication, setPublication] = useState<string>(review?.publication ?? "draft");
  const [reflection, setReflection] = useState<Record<string, string>>((review?.reflection as Record<string, string>) ?? {});
  const [saving, startSaving] = useTransition();

  function save() {
    startSaving(async () => {
      const res = await saveReviewAction({ kind, scope, periodStart, title, reflection, publication: publication as (typeof PUBLICATIONS)[number] });
      if (!res.ok) {
        toast.show(res.error, "error");
        return;
      }
      toast.show("Review saved", "success");
      router.refresh();
    });
  }

  const isMonthly = "weeks" in report;

  return (
    <div className="space-y-8">
      <Section title={`Figures: ${report.from} – ${report.to}`} description="Computed from trades; never stored.">
        <div className="space-y-4">
          {report.byCurrency.map((c) => (
            <div key={c.currency} className="border border-rule-soft p-3">
              <p className="label">{c.currency}</p>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <Figure label="Trades" value={c.summary.trades} />
                <Figure label="Net" value={`${formatNumber(c.summary.net)} ${c.currency}`} />
                <Figure label="Win rate" value={c.summary.winRate === null ? "—" : `${c.summary.winRate}%`} />
                <Figure label="Profit factor" value={c.summary.profitFactor ?? "—"} />
                <Figure label="Expectancy" value={c.summary.expectancy === null ? "—" : `${c.summary.expectancy} ${c.currency}`} />
                <Figure label="Avg R" value={c.summary.averageR ?? "—"} />
                <Figure label="Max drawdown" value={`${formatNumber(c.summary.maxDrawdown)} ${c.currency}`} />
                <Figure label="Streaks (W/L)" value={`${c.summary.maxWinStreak}/${c.summary.maxLossStreak}`} />
              </dl>
            </div>
          ))}
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Figure label="Trading days" value={report.tradingDays} />
            <Figure label="R trades" value={report.rTrades} />
            <Figure label="Net R" value={report.netR ?? "—"} />
            <Figure label="Average R" value={report.averageR ?? "—"} />
            <Figure label="Rule compliance" value={report.ruleCompliance === null ? "—" : `${report.ruleCompliance}%`} />
            <Figure label="Best setup" value={report.bestSetup?.key ?? "—"} />
            <Figure label="Best instrument" value={report.bestInstrument?.key ?? "—"} />
            <Figure label="Most common mistake" value={report.mostCommonMistake ? `${report.mostCommonMistake.key} (${report.mostCommonMistake.count})` : "—"} />
          </dl>
          {report.bestTrade || report.worstTrade ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Figure label="Best trade" value={report.bestTrade ? `${report.bestTrade.instrument} · ${formatNumber(report.bestTrade.net)} ${report.bestTrade.currency}` : "—"} />
              <Figure label="Worst trade" value={report.worstTrade ? `${report.worstTrade.instrument} · ${formatNumber(report.worstTrade.net)} ${report.worstTrade.currency}` : "—"} />
            </dl>
          ) : null}
          {report.long || report.short ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Figure label="Long" value={report.long ? `${report.long.trades} trades, ${formatNumber(report.long.net)}` : "—"} />
              <Figure label="Short" value={report.short ? `${report.short.trades} trades, ${formatNumber(report.short.net)}` : "—"} />
            </dl>
          ) : null}
          {report.sessions.length ? (
            <div>
              <p className="meta">By session</p>
              <dl className="mt-1 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {report.sessions.map((s) => (
                  <Figure key={s.key} label={s.key} value={`${s.summary.trades} · ${formatNumber(s.summary.net)}`} />
                ))}
              </dl>
            </div>
          ) : null}
          {report.accounts.length ? (
            <div>
              <p className="meta">By account</p>
              <dl className="mt-1 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {report.accounts.map((a) => (
                  <Figure key={a.key} label={a.key} value={`${a.summary.trades} · ${formatNumber(a.summary.net)}`} />
                ))}
              </dl>
            </div>
          ) : null}
          {isMonthly ? (
            <div>
              <p className="meta">Weeks</p>
              <dl className="mt-1 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {(report as MonthlyReport).weeks.map((w) => (
                  <Figure key={w.from} label={w.from} value={w.trades ? `${formatNumber(w.net ?? 0)} · ${w.trades} trades` : "No trades"} />
                ))}
              </dl>
              <p className="meta mt-2">
                Best week: {(report as MonthlyReport).bestWeek ?? "—"} · Worst week: {(report as MonthlyReport).worstWeek ?? "—"}
              </p>
            </div>
          ) : null}
        </div>
      </Section>

      <Section title="Reflection">
        <div className="space-y-5">
          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${kind === "weekly" ? "Weekly" : "Monthly"} review — ${periodStart}`} />
          </Field>
          {sections.map(([key, label]) => (
            <Field key={key} label={label}>
              <Textarea value={reflection[key] ?? ""} onChange={(e) => setReflection((r) => ({ ...r, [key]: e.target.value }))} rows={3} />
            </Field>
          ))}
          <Field label="Publication">
            <Select value={publication} onChange={(e) => setPublication(e.target.value)} className="max-w-xs">
              {PUBLICATIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          <Button variant="primary" onClick={save} loading={saving}>
            Save review
          </Button>
        </div>
      </Section>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="meta truncate">{label}</dt>
      <dd className="font-mono text-sm tabular">{value}</dd>
    </div>
  );
}
