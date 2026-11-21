import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewListBody } from "@/components/admin/journal/reviews/review-list";
import { TableSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import type { ReviewScope } from "@/lib/journal/constants";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Monthly reviews" };

export default function MonthlyReviewsPage({ searchParams }: PageProps<"/admin/trading-journal/reviews/monthly">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Reviews" title="Monthly reviews" description="Figures are always computed from trades." />
      <Suspense fallback={<TableSkeleton rows={6} cols={3} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/trading-journal/reviews/monthly">["searchParams"] }) {
  await requireAdminPage();
  const sp = await searchParams;
  const scope = ((sp.scope as ReviewScope) || "forex") as ReviewScope;
  return <ReviewListBody kind="monthly" scope={scope} basePath="/admin/trading-journal/reviews/monthly" />;
}
