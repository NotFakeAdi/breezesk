import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { HomepageEditor } from "@/components/admin/settings/homepage-editor";
import { ViewOnSiteLink } from "@/components/admin/settings/view-link";
import { loadHomepageEditor } from "@/lib/admin/homepage";
import { requireAdminPage } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Homepage · Settings" };

export default async function HomepageSettingsPage() {
  await requireAdminPage();
  const { sections, categories, articles } = await loadHomepageEditor();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="Homepage"
        description="Choose which sections appear on the front page, in what order, and what each one shows."
        actions={<ViewOnSiteLink href="/">View homepage</ViewOnSiteLink>}
      />
      <HomepageEditor initialSections={sections} categories={categories} initialArticles={articles} />
    </div>
  );
}
