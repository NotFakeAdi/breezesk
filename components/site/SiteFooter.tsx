import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { TAGS } from "@/lib/cache";
import { getCategories } from "@/lib/public/queries";
import { getSiteSettings } from "@/lib/settings";
import { SOCIAL_LABELS } from "@/lib/settings/schema";

export async function SiteFooter() {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.settings, TAGS.taxonomy);
  const [{ general, social }, categories] = await Promise.all([getSiteSettings(), getCategories()]);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 border-t border-ink bg-paper md:mt-32">
      <div className="container-page grid gap-10 py-12 md:grid-cols-12 md:py-16">
        <div className="md:col-span-5">
          <p className="headline max-w-md text-[1.75rem] md:text-[2.1rem]">{general.tagline}</p>
          {general.footerNote ? <p className="mt-4 max-w-md text-sm text-muted">{general.footerNote}</p> : null}
        </div>
        <nav aria-label="Sections" className="md:col-span-3">
          <h2 className="label mb-4 text-muted">Sections</h2>
          <ul className="space-y-2">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="link-underline text-[0.9375rem]">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Magazine" className="md:col-span-2">
          <h2 className="label mb-4 text-muted">Magazine</h2>
          <ul className="space-y-2 text-[0.9375rem]">
            <li>
              <Link href="/archive" className="link-underline">
                Archive
              </Link>
            </li>
            <li>
              <Link href="/search" className="link-underline">
                Search
              </Link>
            </li>
            <li>
              <Link href="/about" className="link-underline">
                About
              </Link>
            </li>
            <li>
              <a href="/feed.xml" className="link-underline">
                RSS feed
              </a>
            </li>
          </ul>
        </nav>
        {social.links.length ? (
          <nav aria-label="Elsewhere" className="md:col-span-2">
            <h2 className="label mb-4 text-muted">Elsewhere</h2>
            <ul className="space-y-2 text-[0.9375rem]">
              {social.links.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer me" className="link-underline">
                    {SOCIAL_LABELS[s.platform]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      <div className="container-page overflow-hidden" aria-hidden>
        <p
          className="masthead-wordmark mb-[-0.06em]! select-none font-sans font-extrabold uppercase text-ink"
          style={{ ["--chars" as string]: Math.max(4, general.siteName.length) }}
        >
          {general.siteName}
        </p>
      </div>

      <div className="container-page flex flex-col gap-3 border-t border-ink py-5 md:flex-row md:items-center md:justify-between">
        <p className="meta">
          © {year} {general.authorName}. All rights reserved.
        </p>
        {general.disclaimer ? <p className="meta max-w-2xl normal-case tracking-normal md:text-right">{general.disclaimer}</p> : null}
      </div>
    </footer>
  );
}
