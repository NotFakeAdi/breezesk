import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaLibrary } from "@/components/admin/media/media-library";
import { Bone, GridSkeleton } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { countMediaMissingAlt } from "@/lib/admin/dashboard";
import { requireAdminPage } from "@/lib/auth/dal";
import { listMedia } from "@/lib/media/service";

export const metadata: Metadata = { title: "Media library" };

export default function MediaPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Media"
        title="Library"
        description="Every image uploaded to BreezeSK. Re-encoded on upload, stripped of location data, ready for any article."
      />
      <Suspense fallback={<MediaSkeleton />}>
        <Media />
      </Suspense>
    </div>
  );
}

function MediaSkeleton() {
  return (
    <div className="space-y-8" aria-hidden>
      <div className="flex flex-wrap items-end gap-3">
        <Bone className="h-10 w-full max-w-md" />
        <Bone className="ml-auto h-10 w-40" />
      </div>
      <GridSkeleton count={15} />
    </div>
  );
}

async function Media() {
  await requireAdminPage();
  const [initial, missingAlt] = await Promise.all([listMedia({ limit: 40 }), countMediaMissingAlt()]);
  return <MediaLibrary initialItems={initial.items} initialTotal={initial.total} missingAlt={missingAlt} />;
}
