import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/site/Eyebrow";
import { StatGrid } from "@/components/journal/StatGrid";
import { TradeTable } from "@/components/journal/TradeTable";
import { formatDateKey, formatMoney, formatPercent, formatR, pnlClass, titleCase } from "@/components/journal/format";
import {
  getCombinedOverview,
  getDivisionReport,
  getPublicAccounts,
  getPublicJournalSettings,
  getRecentPublicReviews,
  getRecentPublicTrades,
} from "@/lib/journal/server/public";
import { pageOpenGraph } from "@/lib/public/site";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicJournalSettings();
  const title = settings.title || "Trading journal";
  const description = settings.intro || "A public trading journal: published trades, accounts and weekly/monthly reviews.";
  return {
    title,
    description,
    alternates: { canonical: "/journal" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal" }),
  };
}

export default async function JournalLandingPage() {
  const settings = await getPublicJournalSettings();
  const [forex, crypto, combined, accounts, recentTrades, recentReviews] = await Promise.all([
    getDivisionReport("forex"),
    getDivisionReport("crypto"),
    settings.showCombined ? getCombinedOverview() : Promise.resolve(null),
    getPublicAccounts(),
    getRecentPublicTrades(undefined, 10),
    getRecentPublicReviews(6),
  ]);

  const divisions: { assetClass: "forex" | "crypto"; label: string; report: typeof forex }[] = [
    { assetClass: "forex", label: "Forex", report: forex },
    { assetClass: "crypto", label: "Crypto", report: crypto },
  ];

  return (
    <>
      <header className="container-page pt-7 md:pt-12">
        <Eyebrow>Journal</Eyebrow>
        <h1 className="headline mt-4 max-w-5xl text-[2.8rem] leading-[0.96] sm:text-7xl">{settings.title || "Trading journal"}</h1>
        {settings.intro ? <p className="mt-6 max-w-2xl font-serif text-lg leading-relaxed text-ink-2 md:text-xl">{settings.intro}</p> : null}
      </header>

      {combined ? (
        <section className="container-page mt-10">
          <h2 className="label border-b border-ink pb-3 text-ink">Combined overview</h2>
          <div className="mt-6">
            <StatGrid
              stats={[
                { label: "Trades", value: combined.trades },
                { label: "Win rate", value: formatPercent(combined.winRate) },
                { label: "Net R", value: formatR(combined.netR) },
                {
                  label: `Net (${settings.reportingCurrency})`,
                  value:
                    combined.netMoney && combined.netMoney.total !== null ? (
                      <span className={pnlClass(combined.netMoney.total)}>{formatMoney(combined.netMoney.total, settings.reportingCurrency)}</span>
                    ) : (
                      "—"
                    ),
                  sub: combined.netMoney?.missing.length ? `Missing a rate for ${combined.netMoney.missing.join(", ")}` : combined.netMoney?.method,
                },
              ]}
            />
            {combined.netMoney && combined.netMoney.total === null && combined.netMoney.parts.length ? (
              <ul className="meta mt-3 flex flex-wrap gap-4 normal-case tracking-normal text-muted">
                {combined.netMoney.parts.map((p) => (
                  <li key={p.currency}>
                    {p.currency}: <span className={pnlClass(p.amount)}>{formatMoney(p.amount, p.currency)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="container-page mt-12 grid gap-8 md:grid-cols-2">
        {divisions.map((d) => (
          <div key={d.assetClass} className="border border-rule-soft p-6">
            <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-3">
              <h2 className="headline text-2xl">{d.label}</h2>
              <Link href={`/journal/${d.assetClass}`} className="label link-underline text-ink-2 hover:text-ink">
                Full panel →
              </Link>
            </div>
            <div className="mt-5">
              <StatGrid
                stats={[
                  { label: "Trades", value: d.report.trades },
                  { label: "Win rate", value: formatPercent(d.report.winRate) },
                  {
                    label: `Net`,
                    value: d.report.mainCurrency ? (
                      <span className={pnlClass(d.report.byCurrency[0]?.summary.net)}>{formatMoney(d.report.byCurrency[0]?.summary.net ?? null, d.report.mainCurrency)}</span>
                    ) : (
                      "—"
                    ),
                  },
                ]}
              />
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/journal/${d.assetClass}/trades`} className="label border border-rule-soft px-3 py-2 hover:border-ink">
                Trade log
              </Link>
              <Link href={`/journal/${d.assetClass}/calendar`} className="label border border-rule-soft px-3 py-2 hover:border-ink">
                Calendar
              </Link>
              <Link href={`/journal/${d.assetClass}/accounts`} className="label border border-rule-soft px-3 py-2 hover:border-ink">
                Accounts
              </Link>
            </div>
          </div>
        ))}
      </section>

      {accounts.length ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Public accounts</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.slice(0, 9).map((a) => (
              <li key={a.slug} className="border border-rule-soft p-4">
                <Link href={`/journal/accounts/${a.slug}`} className="voice-title text-ink hover:text-accent hover:underline">
                  {a.nickname}
                </Link>
                <p className="meta mt-1 normal-case tracking-normal text-muted">
                  {titleCase(a.assetClass)}
                  {a.firmName ? <> · {a.firmName}</> : null}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {recentTrades.length ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Recent published trades</h2>
          <div className="mt-6">
            <TradeTable
              trades={recentTrades}
              variant="crypto"
              tradeHref={(slug) => `/journal/${recentTrades.find((t) => t.slug === slug)?.assetClass ?? "forex"}/trades/${slug}`}
              showAccount
            />
          </div>
        </section>
      ) : null}

      {recentReviews.length ? (
        <section className="container-page mt-12">
          <div className="flex items-end justify-between gap-4 border-b border-ink pb-3">
            <h2 className="label text-ink">Recent reviews</h2>
            <Link href="/journal/reviews" className="label link-underline text-ink-2 hover:text-ink">
              All reviews →
            </Link>
          </div>
          <ul className="mt-6 divide-y divide-rule-soft">
            {recentReviews.map((r) => (
              <li key={r.slug} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <Link href={`/journal/reviews/${r.slug}`} className="voice-title text-ink hover:text-accent hover:underline">
                  {r.title}
                </Link>
                <span className="meta normal-case tracking-normal text-muted">
                  {formatDateKey(r.periodStart)} – {formatDateKey(r.periodEnd)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
