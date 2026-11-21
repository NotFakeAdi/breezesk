import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReviewEditor } from "@/components/admin/journal/reviews/review-editor";
import { PanelSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { REVIEW_SCOPES, WEEKLY_REFLECTION_SECTIONS, type ReviewScope } from "@/lib/journal/constants";
import { loadReviewReport } from "@/lib/journal/server/reviews";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Weekly review" };

export default function WeeklyReviewPage({ params }: PageProps<"/admin/trading-journal/reviews/weekly/[scope]/[periodStart]">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Weekly review" title="Review" />
      <Suspense fallback={<PanelSkeleton lines={10} />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/admin/trading-journal/reviews/weekly/[scope]/[periodStart]">["params"] }) {
  await requireAdminPage();
  const { scope, periodStart } = await params;
  if (!(REVIEW_SCOPES as readonly string[]).includes(scope) || !/^\d{4}-\d{2}-\d{2}$/.test(periodStart)) notFound();
  const { report, review } = await loadReviewReport("weekly", scope as ReviewScope, periodStart);
  return <ReviewEditor kind="weekly" scope={scope as ReviewScope} periodStart={periodStart} report={report} review={review} sections={WEEKLY_REFLECTION_SECTIONS} />;
}
