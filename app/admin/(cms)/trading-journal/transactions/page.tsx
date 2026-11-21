import type { Metadata } from "next";
import { Suspense } from "react";
import { TransactionManager } from "@/components/admin/journal/accounts/transaction-manager";
import { Bone, TableSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import type { TransactionKind } from "@/lib/journal/constants";
import { TRANSACTION_KINDS } from "@/lib/journal/constants";
import { listAccountsBasic } from "@/lib/journal/server/accounts";
import { listFirms } from "@/lib/journal/server/firms";
import { economicsSummary, listTransactions } from "@/lib/journal/server/transactions";

export const metadata: Metadata = { title: "Purchases & payouts" };

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export default function TransactionsPage({ searchParams }: PageProps<"/admin/trading-journal/transactions">) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trading journal · Account management"
        title="Purchases & payouts"
        description="Every cash flow with a prop firm — challenge fees, resets, refunds and payouts — kept apart from trading P&L."
      />
      <Suspense fallback={<TransactionsSkeleton />}>
        <Transactions searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function TransactionsSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <Bone className="h-10 w-full max-w-3xl" />
      <TableSkeleton rows={8} cols={5} />
    </div>
  );
}

async function Transactions({ searchParams }: { searchParams: PageProps<"/admin/trading-journal/transactions">["searchParams"] }) {
  await requireAdminPage();
  const sp = await searchParams;
  const kind = first(sp.kind);
  const filter = {
    firmId: first(sp.firm),
    accountId: first(sp.account),
    kind: (TRANSACTION_KINDS as readonly string[]).includes(kind) ? (kind as TransactionKind) : undefined,
    from: first(sp.from),
    to: first(sp.to),
  };
  const [transactions, summary, firms, accounts] = await Promise.all([
    listTransactions({ firmId: filter.firmId || undefined, accountId: filter.accountId || undefined, kind: filter.kind, from: filter.from || undefined, to: filter.to || undefined }),
    economicsSummary({ firmId: filter.firmId || undefined, accountId: filter.accountId || undefined, kind: filter.kind, from: filter.from || undefined, to: filter.to || undefined }),
    listFirms(),
    listAccountsBasic(),
  ]);
  return (
    <TransactionManager
      transactions={transactions}
      summary={summary}
      firms={firms.map((f) => ({ id: f.id, label: f.name }))}
      accounts={accounts.map((a) => ({ id: a.id, label: a.nickname, currency: a.currency }))}
      filter={{ firmId: filter.firmId, accountId: filter.accountId, kind: filter.kind ?? "", from: filter.from, to: filter.to }}
    />
  );
}
