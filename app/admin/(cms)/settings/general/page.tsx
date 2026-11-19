import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { GeneralForm } from "@/components/admin/settings/general-form";
import { requireAdminPage } from "@/lib/auth/dal";
import { getMediaByIds } from "@/lib/media/service";
import { loadSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "General & SEO · Settings" };

export default async function GeneralSettingsPage() {
  await requireAdminPage();
  const { general } = await loadSiteSettings();
  const id = general.defaultOgImageId;
  const media = await getMediaByIds(id ? [id] : []);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="General & SEO"
        description="The magazine’s name and voice, search and sharing defaults, and the standing disclaimer."
      />
      <GeneralForm initial={general} ogImage={id ? (media.get(id) ?? null) : null} />
    </div>
  );
}
