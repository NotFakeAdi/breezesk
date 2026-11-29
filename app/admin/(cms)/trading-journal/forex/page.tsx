import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardPageBody } from "@/components/admin/journal/dashboard/dashboard-page";
import { Bone, PanelSkeleton, StatStripSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Forex dashboard" };

export default function ForexDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Forex" title="Forex dashboard" description="Key stats, equity curve and recent activity for forex." />
      <Suspense fallback={<DashboardSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-hidden>
      <StatStripSkeleton count={4} />
      <Bone className="h-48 w-full" />
      <PanelSkeleton lines={5} />
    </div>
  );
}

async function Content() {
  await requireAdminPage();
  return <DashboardPageBody assetClass="forex" />;
}
