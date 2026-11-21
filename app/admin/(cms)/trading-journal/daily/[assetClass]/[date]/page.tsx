import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PanelSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { DailyEditor } from "@/components/admin/journal/daily/daily-editor";
import { ASSET_CLASSES, ASSET_CLASS_LABELS } from "@/lib/journal/constants";
import { getDailyEditorData } from "@/lib/journal/server/daily";
import { getMediaByIds } from "@/lib/media/service";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Daily journal entry" };

export default function DailyEntryPage({ params }: PageProps<"/admin/trading-journal/daily/[assetClass]/[date]">) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Daily journal" title="Daily entry" />
      <Suspense fallback={<PanelSkeleton lines={8} />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/admin/trading-journal/daily/[assetClass]/[date]">["params"] }) {
  await requireAdminPage();
  const { assetClass, date } = await params;
  if (!(ASSET_CLASSES as readonly string[]).includes(assetClass) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const ac = assetClass as "forex" | "crypto";
  const data = await getDailyEditorData(ac, date);
  const media = data.journal?.media.length ? [...(await getMediaByIds(data.journal.media)).values()] : [];

  return (
    <div className="space-y-6">
      <p className="label">
        {ASSET_CLASS_LABELS[ac]} · {date}
      </p>
      <DailyEditor assetClass={ac} date={date} data={data} media={media} />
    </div>
  );
}
