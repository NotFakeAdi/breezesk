import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewListBody } from "@/components/admin/journal/reviews/review-list";
import { TableSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import type { ReviewScope } from "@/lib/journal/constants";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Weekly reviews" };

export default function WeeklyReviewsPage({ searchParams }: PageProps<"/admin/trading-journal/reviews/weekly">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Reviews" title="Weekly reviews" description="Monday–Sunday. Figures are always computed from trades." />
      <Suspense fallback={<TableSkeleton rows={6} cols={3} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/trading-journal/reviews/weekly">["searchParams"] }) {
  await requireAdminPage();
  const sp = await searchParams;
  const scope = ((sp.scope as ReviewScope) || "forex") as ReviewScope;
  return <ReviewListBody kind="weekly" scope={scope} basePath="/admin/trading-journal/reviews/weekly" />;
}
