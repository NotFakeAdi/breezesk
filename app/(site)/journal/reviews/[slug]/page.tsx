import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Eyebrow } from "@/components/site/Eyebrow";
import { BarRows } from "@/components/journal/BarRows";
import { StatGrid } from "@/components/journal/StatGrid";
import { formatDateKey, formatMoney, formatPercent, formatR, pnlClass, titleCase } from "@/components/journal/format";
import { MONTHLY_REFLECTION_SECTIONS, SESSION_LABELS, WEEKLY_REFLECTION_SECTIONS } from "@/lib/journal/constants";
import { getPublicReviewBySlug, getPublicReviews } from "@/lib/journal/server/public";
import type { MonthlyReport } from "@/lib/journal/reports";
import { pageOpenGraph } from "@/lib/public/site";

export async function generateStaticParams() {
  const reviews = await getPublicReviews();
  return reviews.length ? reviews.map((r) => ({ slug: r.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/journal/reviews/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const review = await getPublicReviewBySlug(slug);
  if (!review) return { title: "Review not found" };
  const description = `${titleCase(review.kind)} review (${titleCase(review.scope)}) for ${formatDateKey(review.periodStart)} – ${formatDateKey(review.periodEnd)}: ${review.report.trades} published trades.`;
  return {
    title: review.title,
    description,
    alternates: { canonical: `/journal/reviews/${slug}` },
    openGraph: await pageOpenGraph({ title: review.title, description, path: `/journal/reviews/${slug}` }),
  };
}

function tradeHref(scope: string, slug?: string) {
  if (!slug || (scope !== "forex" && scope !== "crypto")) return null;
  return `/journal/${scope}/trades/${slug}`;
}

export default async function ReviewPage({ params }: PageProps<"/journal/reviews/[slug]">) {
  const { slug } = await params;
  const review = await getPublicReviewBySlug(slug);
  if (!review) notFound();

  const { report } = review;
  const sections = review.kind === "weekly" ? WEEKLY_REFLECTION_SECTIONS : MONTHLY_REFLECTION_SECTIONS;
  const monthly = review.kind === "monthly" ? (report as MonthlyReport) : null;
  const mainCurrency = report.mainCurrency ?? "USD";

  return (
    <>
      <header className="container-page pt-7 md:pt-10">
        <Eyebrow>Reviews</Eyebrow>
        <h1 className="headline mt-4 text-[2.4rem] leading-[0.98] sm:text-5xl">{review.title}</h1>
        <p className="meta mt-3 normal-case tracking-normal text-muted">
          {titleCase(review.kind)} · {titleCase(review.scope)} · {formatDateKey(review.periodStart)} – {formatDateKey(review.periodEnd)}
        </p>
      </header>

      <div className="container-page mt-10">
        <StatGrid
          stats={[
            { label: "Trades", value: report.trades },
            { label: "Win rate", value: formatPercent(report.winRate) },
            { label: "Net R", value: formatR(report.netR) },
            ...report.byCurrency.slice(0, 3).map((c) => ({ label: `Net (${c.currency})`, value: <span className={pnlClass(c.summary.net)}>{formatMoney(c.summary.net, c.currency)}</span> })),
          ]}
        />
      </div>

      {monthly ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Week by week</h2>
          <div className="mt-6 overflow-x-auto border border-rule-soft">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="label border-b border-rule-soft bg-paper-2/60 text-muted">
                  <th className="p-2.5 text-left">Week</th>
                  <th className="p-2.5 text-right">Trades</th>
                  <th className="p-2.5 text-right">Net</th>
                  <th className="p-2.5 text-right">R</th>
                </tr>
              </thead>
              <tbody>
                {monthly.weeks.map((w) => (
                  <tr key={w.from} className="border-b border-rule-soft last:border-b-0">
                    <td className="voice-title p-2.5 text-ink">
                      {formatDateKey(w.from)} – {formatDateKey(w.to)}
                    </td>
                    <td className="meta tabular p-2.5 text-right normal-case tracking-normal text-muted">{w.trades}</td>
                    <td className={`meta tabular p-2.5 text-right normal-case tracking-normal ${pnlClass(w.net)}`}>{formatMoney(w.net, mainCurrency)}</td>
                    <td className={`meta tabular p-2.5 text-right normal-case tracking-normal ${pnlClass(w.r ?? w.net)}`}>{formatR(w.r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="container-page mt-12 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="label border-b border-ink pb-3 text-ink">Standouts</h2>
          <dl className="mt-6 space-y-4">
            {report.bestTrade ? (
              <div>
                <dt className="label text-muted">Best trade</dt>
                <dd className="voice-title mt-1">
                  {tradeHref(review.scope, report.bestTrade.slug) ? (
                    <Link href={tradeHref(review.scope, report.bestTrade.slug)!} className="hover:text-accent hover:underline">
                      {report.bestTrade.instrument} · {formatMoney(report.bestTrade.net, report.bestTrade.currency)}
                    </Link>
                  ) : (
                    <span>
                      {report.bestTrade.instrument} · {formatMoney(report.bestTrade.net, report.bestTrade.currency)}
                    </span>
                  )}
                </dd>
              </div>
            ) : null}
            {report.worstTrade ? (
              <div>
                <dt className="label text-muted">Worst trade</dt>
                <dd className="voice-title mt-1">
                  {tradeHref(review.scope, report.worstTrade.slug) ? (
                    <Link href={tradeHref(review.scope, report.worstTrade.slug)!} className="hover:text-accent hover:underline">
                      {report.worstTrade.instrument} · {formatMoney(report.worstTrade.net, report.worstTrade.currency)}
                    </Link>
                  ) : (
                    <span>
                      {report.worstTrade.instrument} · {formatMoney(report.worstTrade.net, report.worstTrade.currency)}
                    </span>
                  )}
                </dd>
              </div>
            ) : null}
            {report.bestSetup ? (
              <div>
                <dt className="label text-muted">Best setup</dt>
                <dd className="voice-title mt-1">{report.bestSetup.key}</dd>
              </div>
            ) : null}
            {report.bestInstrument ? (
              <div>
                <dt className="label text-muted">Best instrument</dt>
                <dd className="voice-title mt-1">{report.bestInstrument.key}</dd>
              </div>
            ) : null}
            {report.mostCommonMistake ? (
              <div>
                <dt className="label text-muted">Most common mistake</dt>
                <dd className="voice-title mt-1">
                  {report.mostCommonMistake.key} ({report.mostCommonMistake.count})
                </dd>
              </div>
            ) : null}
            {report.ruleCompliance !== null ? (
              <div>
                <dt className="label text-muted">Rule compliance</dt>
                <dd className="voice-title mt-1">{formatPercent(report.ruleCompliance)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
        {report.sessions.length ? (
          <div>
            <h2 className="label border-b border-ink pb-3 text-ink">Sessions</h2>
            <div className="mt-6">
              <BarRows rows={report.sessions} currency={mainCurrency} labelOf={(k) => SESSION_LABELS[k as keyof typeof SESSION_LABELS] ?? k} />
            </div>
          </div>
        ) : null}
      </section>

      <section className="container-page mt-12">
        <h2 className="label border-b border-ink pb-3 text-ink">Reflection</h2>
        <div className="mt-6 space-y-8">
          {sections
            .filter(([key]) => review.reflection[key]?.trim())
            .map(([key, label]) => (
              <div key={key}>
                <h3 className="label text-muted">{label}</h3>
                <p className="mt-2 max-w-3xl whitespace-pre-wrap font-serif text-base leading-relaxed text-ink-2">{review.reflection[key]}</p>
              </div>
            ))}
        </div>
      </section>
    </>
  );
}
