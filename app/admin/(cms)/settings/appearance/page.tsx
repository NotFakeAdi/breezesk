import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { AppearanceForm } from "@/components/admin/settings/appearance-form";
import { ViewOnSiteLink } from "@/components/admin/settings/view-link";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Appearance · Settings" };

export default async function AppearanceSettingsPage() {
  await requireAdminPage();
  const { appearance, general } = await loadSiteSettings();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="Appearance"
        description="The magazine is ink on paper by design. These are the few things you can tune."
        actions={<ViewOnSiteLink href="/">View site</ViewOnSiteLink>}
      />
      <AppearanceForm initial={appearance} siteName={general.siteName} />
    </div>
  );
}
