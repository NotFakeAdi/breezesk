import type { Metadata } from "next";
import { Suspense } from "react";
import { MistakeTagManager, type MistakeTagRow } from "@/components/admin/journal/config/mistake-tag-manager";
import { TableSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { listMistakeTags, mistakeTagStats } from "@/lib/journal/server/tags";

export const metadata: Metadata = { title: "Mistake tags" };

export default function MistakesPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Configuration" title="Mistake tags" description="The recurring errors you tag trades with, and how much they've cost." />
      <Suspense fallback={<TableSkeleton rows={5} cols={5} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireAdminPage();
  const tags = await listMistakeTags();
  const rows: MistakeTagRow[] = await Promise.all(tags.map(async (t) => ({ ...t, stats: await mistakeTagStats(t.id) })));
  return <MistakeTagManager tags={rows} />;
}
