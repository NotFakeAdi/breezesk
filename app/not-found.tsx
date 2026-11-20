import type { Metadata } from "next";
import Link from "next/link";
import { fontVariables } from "./fonts";

// Next adds the noindex tag to 404s itself. No canonical: a missing page isn't the front page.
export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className={`${fontVariables} flex min-h-dvh flex-col bg-paper text-ink`}>
      <header className="container-page flex h-14 items-center border-b border-ink md:h-16">
        <Link href="/" className="font-sans text-[1.125rem] font-extrabold uppercase tracking-[-0.035em]">
          BreezeSK
        </Link>
      </header>
      <main className="container-page flex flex-1 flex-col justify-center py-20">
        <p className="meta">Error 404</p>
        <h1 className="headline mt-4 max-w-4xl text-[3.25rem] leading-[0.95] sm:text-7xl lg:text-[7rem]">This page isn’t here.</h1>
        <p className="mt-8 max-w-xl font-serif text-xl text-ink-2">
          It may have moved, or I never wrote it. The archive has everything I’ve published.
        </p>
        <div className="mt-10 flex flex-wrap gap-6 border-t border-ink pt-5">
          <Link href="/" className="label link-underline">
            Front page →
          </Link>
          <Link href="/archive" className="label link-underline">
            The archive →
          </Link>
          <Link href="/search" className="label link-underline">
            Search →
          </Link>
        </div>
      </main>
    </div>
  );
}
