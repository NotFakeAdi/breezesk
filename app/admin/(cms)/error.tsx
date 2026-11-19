"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClass } from "@/components/admin/ui";

/** Error boundary for CMS pages. The shell (sidebar) stays usable; only the page area is replaced. */
export default function CmsError({ error, retry }: { error: unknown; retry: () => void; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  return (
    <div role="alert" className="mx-auto max-w-xl py-16 md:py-24">
      <p className="label text-danger">Something went wrong</p>
      <h1 className="headline mt-3 text-4xl">This page could not be loaded.</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Nothing you saved has been lost. It is usually a passing problem, such as the database being briefly unreachable. Try again,
        or go back to the dashboard.
      </p>
      {digest ? <p className="meta mt-4 normal-case">Reference: {digest}</p> : null}
      <div className="mt-8 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => retry()}>
          Try again
        </Button>
        <Link href="/admin" className={buttonClass("secondary")}>
          Dashboard
        </Link>
      </div>
    </div>
  );
}
