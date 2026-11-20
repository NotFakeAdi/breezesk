import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { SocialForm } from "@/components/admin/settings/social-form";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadSiteSettings } from "@/lib/settings";
import { getSpotifyStatus } from "@/lib/spotify";
import { spotifyNotice } from "@/lib/spotify-view";

export const metadata: Metadata = { title: "Social links · Settings" };

export default async function SocialSettingsPage({ searchParams }: PageProps<"/admin/settings/social">) {
  await requireAdminPage();
  const [{ social }, spotify, params] = await Promise.all([loadSiteSettings(), getSpotifyStatus(), searchParams]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Website"
        title="Social links"
        description="Your profiles elsewhere. The public site lists them in the order you set here. Links must use https:// (or mailto: for email)."
      />
      {/* `?spotify=…` is set by the Spotify OAuth callback; the form shows it once, then drops it from the URL. */}
      <SocialForm initial={social} spotify={spotify} spotifyNotice={spotifyNotice(params.spotify)} />
    </div>
  );
}
