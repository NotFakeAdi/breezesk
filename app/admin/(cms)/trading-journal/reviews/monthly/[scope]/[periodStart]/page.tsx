import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReviewEditor } from "@/components/admin/journal/reviews/review-editor";
import { PanelSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { MONTHLY_REFLECTION_SECTIONS, REVIEW_SCOPES, type ReviewScope } from "@/lib/journal/constants";
import { loadReviewReport } from "@/lib/journal/server/reviews";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Monthly review" };

export default function MonthlyReviewPage({ params }: PageProps<"/admin/trading-journal/reviews/monthly/[scope]/[periodStart]">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Monthly review" title="Review" />
      <Suspense fallback={<PanelSkeleton lines={10} />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/admin/trading-journal/reviews/monthly/[scope]/[periodStart]">["params"] }) {
  await requireAdminPage();
  const { scope, periodStart } = await params;
  if (!(REVIEW_SCOPES as readonly string[]).includes(scope) || !/^\d{4}-\d{2}-\d{2}$/.test(periodStart)) notFound();
  const { report, review } = await loadReviewReport("monthly", scope as ReviewScope, periodStart);
  return <ReviewEditor kind="monthly" scope={scope as ReviewScope} periodStart={periodStart} report={report} review={review} sections={MONTHLY_REFLECTION_SECTIONS} />;
}
