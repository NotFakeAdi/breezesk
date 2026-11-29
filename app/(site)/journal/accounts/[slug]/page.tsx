import { FUNDING_LABELS, fundingSource } from "@/lib/journal/constants";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Eyebrow } from "@/components/site/Eyebrow";
import { RuleProgress } from "@/components/journal/RuleProgress";
import { StatGrid } from "@/components/journal/StatGrid";
import { TradeTable } from "@/components/journal/TradeTable";
import { formatDateKey, formatMoney, pnlClass, titleCase } from "@/components/journal/format";
import { getPublicAccountGoals, getPublicAccounts, getPublicAccountBySlug } from "@/lib/journal/server/public";
import { AccountGoals } from "@/components/journal/AccountGoals";
import { pageOpenGraph } from "@/lib/public/site";

export async function generateStaticParams() {
  const accounts = await getPublicAccounts();
  return accounts.length ? accounts.map((a) => ({ slug: a.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/journal/accounts/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const account = await getPublicAccountBySlug(slug);
  if (!account) return { title: "Account not found" };
  const title = `${account.nickname} — journal account`;
  const description = `${titleCase(account.assetClass)} account${account.firmName ? ` with ${account.firmName}` : ""}, tracked in the public trading journal.`;
  return {
    title,
    description,
    alternates: { canonical: `/journal/accounts/${slug}` },
    openGraph: await pageOpenGraph({ title, description, path: `/journal/accounts/${slug}` }),
  };
}

export default async function JournalAccountPage({ params }: PageProps<"/journal/accounts/[slug]">) {
  const { slug } = await params;
  const [account, [goals]] = await Promise.all([getPublicAccountBySlug(slug), getPublicAccountGoals({ slug })]);
  if (!account) notFound();

  return (
    <>
      <header className="container-page pt-7 md:pt-10">
        <Eyebrow>{titleCase(account.assetClass)} account</Eyebrow>
        <h1 className="headline mt-4 text-[2.6rem] leading-[0.98] sm:text-6xl">{account.nickname}</h1>
        <p className="meta mt-3 normal-case tracking-normal text-muted">
          <span className="text-accent">{FUNDING_LABELS[fundingSource(account.accountKind)]} account</span> · {titleCase(account.accountKind)} ·{" "}
          {titleCase(account.challengeType)}
          {account.firmName ? <> · {account.firmName}</> : null}
          {account.platform ? <> · {account.platform}</> : null}
          {" · "}
          {account.visibility === "public" ? "Fully public" : "Partly public"}
        </p>
        {account.publicNotes ? <p className="mt-6 max-w-2xl font-serif text-lg leading-relaxed text-ink-2">{account.publicNotes}</p> : null}
      </header>

      <div className="container-page mt-10">
        <StatGrid
          stats={[
            ...(account.size ? [{ label: "Starting capital", value: formatMoney(account.size.startingBalance ?? account.size.accountSize, account.currency, false) }] : []),
            ...(account.balance
              ? [
                  { label: "Recorded balance", value: formatMoney(account.balance.recordedBalance, account.currency, false) },
                  { label: "Recorded equity", value: formatMoney(account.balance.recordedEquity, account.currency, false) },
                ]
              : []),
            ...(account.pnl
              ? [{ label: "Published net P&L", value: <span className={pnlClass(account.pnl.net)}>{formatMoney(account.pnl.net, account.currency)}</span>, sub: `${account.pnl.trades} trades` }]
              : []),
            ...(account.currentPhase ? [{ label: "Current phase", value: account.currentPhase.name, sub: titleCase(account.currentPhase.status) }] : []),
          ]}
        />
      </div>

      {account.phases && account.phases.length ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Phase history</h2>
          <ul className="mt-6 divide-y divide-rule-soft border border-rule-soft">
            {account.phases.map((p, i) => (
              <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 p-3">
                <span className="voice-title text-ink">{p.name}</span>
                <span className="meta normal-case tracking-normal text-muted">
                  {titleCase(p.status)}
                  {p.startedOn ? <> · {formatDateKey(p.startedOn)}</> : null}
                  {p.endedOn ? <> → {formatDateKey(p.endedOn)}</> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {goals ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Goals overview</h2>
          <div className="mt-6">
            <AccountGoals inputs={goals.inputs} preparedAt={goals.preparedAt} />
          </div>
        </section>
      ) : null}

      {account.rules ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Rule progress</h2>
          <div className="mt-6">
            <RuleProgress evaluation={account.rules} />
          </div>
        </section>
      ) : null}

      {account.showTrades ? (
        <section className="container-page mt-12">
          <h2 className="label border-b border-ink pb-3 text-ink">Published trades</h2>
          <div className="mt-6">
            <TradeTable
              trades={account.trades}
              variant={account.assetClass}
              tradeHref={(s) => `/journal/${account.assetClass}/trades/${s}`}
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
