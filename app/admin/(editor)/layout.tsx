import type { ReactNode } from "react";

/**
 * Full-screen editor chrome: no CMS sidebar, just the paper. Static on
 * purpose — the page authorises itself and loads data under loading.tsx's
 * Suspense boundary.
 */
export default function EditorLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-paper text-ink">{children}</div>;
}
