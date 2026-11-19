import { HeaderSkeleton, LoadingAnnouncement, PanelSkeleton, StatStripSkeleton } from "@/components/admin/skeletons";

/** Route-level fallback for CMS pages (the sidebar stays put; only the page area shows this). */
export default function CmsLoading() {
  return (
    <div className="space-y-10">
      <LoadingAnnouncement />
      <HeaderSkeleton />
      <StatStripSkeleton count={4} />
      <div className="grid gap-12 lg:grid-cols-12">
        <PanelSkeleton className="lg:col-span-7" lines={6} />
        <PanelSkeleton className="lg:col-span-5" lines={4} />
      </div>
    </div>
  );
}
