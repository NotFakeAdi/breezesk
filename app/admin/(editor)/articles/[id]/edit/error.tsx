"use client";

import Link from "next/link";
import { Button, buttonClass } from "@/components/admin/ui";

export default function EditorError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="label text-danger">Something went wrong</p>
      <h1 className="headline mt-3 text-4xl">The editor couldn’t load</h1>
      <p className="mt-3 max-w-md text-sm text-muted">
        Nothing you saved has been lost. Try again, or go back to the article list.
      </p>
      <div className="mt-8 flex gap-2">
        <Link href="/admin/articles" className={buttonClass("secondary", "md")}>
          Articles
        </Link>
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
      </div>
    </main>
  );
}
