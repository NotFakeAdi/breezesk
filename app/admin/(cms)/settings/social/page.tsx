import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { SocialForm } from "@/components/admin/settings/social-form";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Social links · Settings" };

export default async function SocialSettingsPage() {
  await requireAdminPage();
  const { social } = await loadSiteSettings();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="Social links"
        description="Your profiles elsewhere. The public site lists them in the order you set here. Links must use https:// (or mailto: for email)."
      />
      <SocialForm initial={social} />
    </div>
  );
}
