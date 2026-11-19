import { Suspense } from "react";
import { AnnouncementBar } from "@/components/site/Announcement";
import { PageViewBeacon } from "@/components/site/client";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <AnnouncementBar />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <Suspense fallback={null}>
        <PageViewBeacon />
      </Suspense>
    </div>
  );
}
