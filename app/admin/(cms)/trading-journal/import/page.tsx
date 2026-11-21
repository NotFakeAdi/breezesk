import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { db, schema } from "@/db";
import { ImportHistory } from "@/components/admin/journal/import/import-history";
import { ImportWizard } from "@/components/admin/journal/import/import-wizard";
import { Section } from "@/components/admin/section";
import { Bone } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { listImportBatches } from "@/lib/journal/server/import";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Import / export" };

export default function ImportExportPage() {
  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Trading journal" title="Import / export" description="Bring in trade history as draft trades, or download your data." />
      <Suspense fallback={<Bone className="h-96 w-full" aria-hidden />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireAdminPage();
  const [accounts, phases, batches] = await Promise.all([
    db().select({ id: schema.tjAccounts.id, nickname: schema.tjAccounts.nickname, assetClass: schema.tjAccounts.assetClass }).from(schema.tjAccounts),
    db().select({ id: schema.tjAccountPhases.id, name: schema.tjAccountPhases.name, accountId: schema.tjAccountPhases.accountId }).from(schema.tjAccountPhases),
    listImportBatches(),
  ]);

  return (
    <div className="space-y-10">
      <Section title="Import trades" description="CSV upload, read in your browser. Imported trades are created as drafts in one batch you can remove later.">
        <ImportWizard accounts={accounts} phases={phases} />
      </Section>

      <Section title="Import history">
        <ImportHistory batches={batches} />
      </Section>

      <Section title="Export" description="CSV or JSON downloads of your journal data.">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { href: "/admin/trading-journal/export/all-trades?format=csv", label: "All trades (CSV)" },
            { href: "/admin/trading-journal/export/all-trades?format=json", label: "All trades (JSON)" },
            { href: "/admin/trading-journal/export/forex-trades?format=csv", label: "Forex trades (CSV)" },
            { href: "/admin/trading-journal/export/crypto-trades?format=csv", label: "Crypto trades (CSV)" },
            { href: "/admin/trading-journal/export/daily-journals?format=json", label: "Daily journals (JSON)" },
            { href: "/admin/trading-journal/export/reviews?kind=weekly&format=json", label: "Weekly reviews (JSON)" },
            { href: "/admin/trading-journal/export/reviews?kind=monthly&format=json", label: "Monthly reviews (JSON)" },
            { href: "/admin/trading-journal/export/transactions?format=csv", label: "Transactions (CSV)" },
            { href: "/admin/trading-journal/export/backup", label: "Full JSON backup" },
          ].map((e) => (
            <li key={e.href}>
              <Link href={e.href} className="block border border-rule-soft px-3 py-2 text-sm hover:border-ink">
                {e.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="meta mt-3">
          For one account or a date range, add <code>&amp;accountId=…</code> or <code>&amp;from=YYYY-MM-DD&amp;to=YYYY-MM-DD</code> to the trade export
          links above.
        </p>
      </Section>
    </div>
  );
}
