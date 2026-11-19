"use client";

import Link from "next/link";

export default function SiteError({ retry }: { error: unknown; retry: () => void; reset: () => void }) {
  return (
    <div className="container-page py-28">
      <p className="meta">Something went wrong</p>
      <h1 className="headline mt-4 max-w-3xl text-5xl md:text-6xl">This page could not be loaded.</h1>
      <p className="mt-6 max-w-xl font-serif text-xl text-ink-2">A temporary problem stopped this page from rendering. Trying again usually fixes it.</p>
      <div className="mt-10 flex flex-wrap gap-6 border-t border-ink pt-5">
        <button type="button" onClick={() => retry()} className="label link-underline">
          Try again →
        </button>
        <Link href="/" className="label link-underline">
          Front page →
        </Link>
      </div>
    </div>
  );
}
