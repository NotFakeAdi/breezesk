import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { TAGS } from "@/lib/cache";
import { getCategories } from "@/lib/public/queries";
import { getSiteSettings } from "@/lib/settings";
import { SOCIAL_LABELS } from "@/lib/settings/schema";
import { TwoTone } from "./TwoTone";

/** Ink-black colophon: tagline, section index, links, wordmark and disclaimer. */
export async function SiteFooter() {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.settings, TAGS.taxonomy);
  const [{ general, social }, categories] = await Promise.all([getSiteSettings(), getCategories()]);
  const year = new Date().getFullYear();
  const heading = "label mb-4 flex items-center gap-2 text-paper/55";

  return (
    <footer className="mt-24 border-t border-paper/15 bg-ink text-paper selection:bg-paper selection:text-ink md:mt-32">
      <div className="container-page grid gap-10 py-14 md:grid-cols-12 md:py-20">
        <div className="md:col-span-5">
          <TwoTone
            as="p"
            text={general.tagline}
            className="headline max-w-md text-[1.85rem] leading-[1.1] md:text-[2.35rem]"
            quietClassName="text-paper/50"
          />
          {general.footerNote ? <p className="mt-5 max-w-md text-sm leading-relaxed text-paper/60">{general.footerNote}</p> : null}
        </div>
        <nav aria-label="Sections" className="md:col-span-3">
          <h2 className={heading}>
            <span aria-hidden className="size-1.5 bg-accent" />
            Sections
          </h2>
          <ul className="space-y-2">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="link-underline text-[0.9375rem] text-paper/90 hover:text-paper">
                  {c.name}
                </Link>
                {c.count ? <sup className="ml-1 font-mono text-[0.625rem] tabular text-paper/45">{c.count}</sup> : null}
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Magazine" className="md:col-span-2">
          <h2 className={heading}>Magazine</h2>
          <ul className="space-y-2 text-[0.9375rem] text-paper/90">
            <li>
              <Link href="/archive" className="link-underline hover:text-paper">
                Archive
              </Link>
            </li>
            <li>
              <Link href="/search" className="link-underline hover:text-paper">
                Search
              </Link>
            </li>
            <li>
              <Link href="/about" className="link-underline hover:text-paper">
                About
              </Link>
            </li>
            <li>
              <a href="/feed.xml" className="link-underline hover:text-paper">
                RSS feed
              </a>
            </li>
          </ul>
        </nav>
        {social.links.length ? (
          <nav aria-label="Elsewhere" className="md:col-span-2">
            <h2 className={heading}>Elsewhere</h2>
            <ul className="space-y-2 text-[0.9375rem] text-paper/90">
              {social.links.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer me" className="link-underline hover:text-paper">
                    {SOCIAL_LABELS[s.platform]} ↗
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      <div className="container-page overflow-hidden" aria-hidden>
        <p
          className="masthead-wordmark mb-[-0.06em]! select-none font-sans font-extrabold uppercase text-paper"
          style={{ ["--chars" as string]: Math.max(4, general.siteName.length) }}
        >
          {general.siteName}
        </p>
      </div>

      <div className="container-page flex flex-col gap-3 border-t border-paper/15 py-5 md:flex-row md:items-center md:justify-between">
        <p className="meta text-paper/55">
          © {year} {general.authorName}. All rights reserved.
        </p>
        {general.disclaimer ? (
          <p className="meta max-w-2xl normal-case tracking-normal text-paper/55 md:text-right">{general.disclaimer}</p>
        ) : null}
      </div>
    </footer>
  );
}
