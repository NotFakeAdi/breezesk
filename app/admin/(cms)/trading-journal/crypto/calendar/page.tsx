import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarPageBody, type CalendarSearchParams } from "@/components/admin/journal/calendar/calendar-page";
import { Bone } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Crypto calendar" };

export default function CryptoCalendarPage({ searchParams }: PageProps<"/admin/trading-journal/crypto/calendar">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Crypto" title="Calendar" description="Net P&L, trades and daily R by day. Click a day to see its trades." />
      <Suspense fallback={<Bone className="h-96 w-full" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/trading-journal/crypto/calendar">["searchParams"] }) {
  await requireAdminPage();
  const params = (await searchParams) as CalendarSearchParams;
  return <CalendarPageBody assetClass="crypto" searchParams={params} basePath="/admin/trading-journal/crypto/calendar" />;
}
