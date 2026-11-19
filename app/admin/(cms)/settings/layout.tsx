import type { ReactNode } from "react";
import { SettingsNav } from "@/components/admin/settings/settings-nav";

/**
 * Website settings shell: the sub-navigation shared by every settings page.
 * Static (no data access), so it needs no Suspense boundary; each page checks
 * auth and loads its own data under its `loading.tsx`.
 */
export default function WebsiteSettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-8">
      <SettingsNav />
      {children}
    </div>
  );
}
