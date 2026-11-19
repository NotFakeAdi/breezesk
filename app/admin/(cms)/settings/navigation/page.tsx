import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { NavigationForm } from "@/components/admin/settings/navigation-form";
import { ViewOnSiteLink } from "@/components/admin/settings/view-link";
import { listTaxonomy } from "@/lib/articles/service";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Navigation · Settings" };

export default async function NavigationSettingsPage() {
  await requireAdminPage();
  const [settings, taxonomy] = await Promise.all([loadSiteSettings(), listTaxonomy()]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="Navigation"
        description="The links in the site header. Up to 10, shown in the order you set here."
        actions={<ViewOnSiteLink href="/">View site</ViewOnSiteLink>}
      />
      <NavigationForm
        initial={settings.navigation}
        categories={taxonomy.categories}
        siteName={settings.general.siteName}
      />
    </div>
  );
}
