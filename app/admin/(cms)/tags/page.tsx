import type { Metadata } from "next";
import { Suspense } from "react";
import { Bone, TableSkeleton } from "@/components/admin/skeletons";
import { TagManager } from "@/components/admin/taxonomy/tag-manager";
import { PageHeader } from "@/components/admin/ui";
import { listTagsWithCounts } from "@/lib/admin/taxonomy";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Tags" };

export default function TagsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="Tags"
        description="Finer-grained subjects that cut across categories. Tidy duplicates by merging them."
      />
      <Suspense fallback={<TagsSkeleton />}>
        <Tags />
      </Suspense>
    </div>
  );
}

function TagsSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="flex flex-wrap items-center gap-3">
        <Bone className="h-10 w-full max-w-sm" />
        <Bone className="h-10 w-40" />
        <Bone className="ml-auto h-10 w-28" />
      </div>
      <TableSkeleton rows={8} cols={4} />
    </div>
  );
}

async function Tags() {
  await requireAdminPage();
  const tags = await listTagsWithCounts();
  return <TagManager tags={tags} />;
}
