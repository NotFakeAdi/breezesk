import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Disclaimer } from "@/components/journal/Disclaimer";
import { DivisionNav } from "@/components/journal/DivisionNav";
import { getPublicJournalSettings } from "@/lib/journal/server/public";

/**
 * Every /journal route is a 404 when the admin hasn't turned the public
 * journal on. The division tabs and the disclaimer are shared chrome around
 * every page underneath, per-page content supplies its own Eyebrow/title.
 */
export default async function JournalLayout({ children }: { children: ReactNode }) {
  const settings = await getPublicJournalSettings();
  if (!settings.publicEnabled) notFound();

  return (
    <div>
      <DivisionNav />
      {children}
      <div className="container-page mb-16">
        <Disclaimer extra={settings.disclaimer} />
      </div>
    </div>
  );
}
