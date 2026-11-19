import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { AboutForm } from "@/components/admin/settings/about-form";
import { ViewOnSiteLink } from "@/components/admin/settings/view-link";
import { requireAdminPage } from "@/lib/auth/dal";
import { getMediaByIds } from "@/lib/media/service";
import { loadSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "About page · Settings" };

export default async function AboutSettingsPage() {
  await requireAdminPage();
  const { about } = await loadSiteSettings();
  const media = await getMediaByIds(about.portraitId ? [about.portraitId] : []);
  const portrait = about.portraitId ? (media.get(about.portraitId) ?? null) : null;
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="About page"
        description="The page that introduces you and the magazine."
        actions={<ViewOnSiteLink href="/about">View About page</ViewOnSiteLink>}
      />
      <AboutForm initial={about} portrait={portrait} />
    </div>
  );
}
