import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalyticsPageBody, type AnalyticsSearchParams } from "@/components/admin/journal/analytics/analytics-page";
import { Bone, PanelSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "EURUSD analytics" };

export default function ForexAnalyticsPage({ searchParams }: PageProps<"/admin/trading-journal/forex/analytics">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Forex · EURUSD" title="Analytics" description="Every figure here comes from one filtered set of closed EURUSD trades." />
      <Suspense fallback={<AnalyticsSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-8" aria-hidden>
      <Bone className="h-16 w-full" />
      <Bone className="h-40 w-full" />
      <PanelSkeleton lines={6} />
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/trading-journal/forex/analytics">["searchParams"] }) {
  await requireAdminPage();
  const params = (await searchParams) as AnalyticsSearchParams;
  return <AnalyticsPageBody assetClass="forex" searchParams={params} basePath="/admin/trading-journal/forex/analytics" />;
}
