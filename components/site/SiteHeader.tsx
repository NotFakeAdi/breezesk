import Link from "next/link";
import { Suspense } from "react";
import { getPrimaryNav } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";
import { HomeLink } from "./HomeLink";
import { MobileMenu } from "./MobileMenu";
import { NavLinks, NavLinksView } from "./NavLinks";

export async function SiteHeader() {
  const [{ general, social }, nav] = await Promise.all([getSiteSettings(), getPrimaryNav()]);

  return (
    <header className="site-header sticky top-0 z-40 border-b border-ink bg-paper/95 backdrop-blur-[2px] supports-[backdrop-filter]:bg-paper/90">
      <a
        href="#main"
        className="label sr-only z-50 bg-ink px-3 py-2 text-paper focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <div className="container-page flex h-14 items-center gap-6 md:h-16">
        <HomeLink
          className="shrink-0 font-sans text-[1.0625rem] font-extrabold uppercase leading-none tracking-[-0.035em] md:text-[1.25rem]"
          aria-label={`${general.siteName} — home`}
        >
          {general.siteName}
        </HomeLink>

        <nav aria-label="Sections" className="hidden min-w-0 flex-1 justify-center lg:flex">
          <Suspense fallback={<NavLinksView links={nav} activePath={null} />}>
            <NavLinks links={nav} />
          </Suspense>
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <Link
            href="/search"
            className="label inline-flex h-9 items-center gap-2 px-2 text-ink hover:text-accent"
            aria-label="Search"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m20 20-4.6-4.6" />
            </svg>
            <span className="hidden sm:inline">Search</span>
          </Link>
          <Link href="/about" className="label hidden h-9 items-center px-2 hover:text-accent lg:inline-flex">
            About
          </Link>
          <Suspense fallback={<span className="label inline-flex h-9 items-center px-2 lg:hidden">Menu</span>}>
            <MobileMenu nav={nav} siteName={general.siteName} social={social.links} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
