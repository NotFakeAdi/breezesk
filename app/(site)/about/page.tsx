import type { Metadata } from "next";
import Image from "next/image";
import { RichContent } from "@/components/content/RichContent";
import { Eyebrow } from "@/components/site/Eyebrow";
import { Faq } from "@/components/site/Faq";
import { collectMediaIds } from "@/lib/content/sanitize";
import { getMediaByIds } from "@/lib/media/service";
import { getMedia } from "@/lib/public/queries";
import { pageOpenGraph } from "@/lib/public/site";
import { getSiteSettings } from "@/lib/settings";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { SOCIAL_LABELS } from "@/lib/settings/schema";
import { extractText } from "@/lib/content/text";

export async function generateMetadata(): Promise<Metadata> {
  const { about, general } = await getSiteSettings();
  const description = about.intro || general.description;
  return {
    title: about.title,
    description,
    alternates: { canonical: "/about" },
    openGraph: await pageOpenGraph({ title: about.title, description, path: "/about" }),
  };
}

async function contentMedia(ids: string[]) {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.media);
  return Object.fromEntries(await getMediaByIds(ids));
}

export default async function AboutPage() {
  const { about, general, social } = await getSiteSettings();
  const [portrait, media] = await Promise.all([getMedia(about.portraitId), contentMedia(collectMediaIds(about.content))]);
  const hasContent = extractText(about.content).trim().length > 0;

  return (
    <article className="pb-8">
      <header className="container-page pt-7 md:pt-12">
        <Eyebrow>About</Eyebrow>
        <div className="mt-4 grid gap-10 md:grid-cols-12">
          <div className={portrait ? "md:col-span-8" : "md:col-span-12"}>
            <h1 className="headline text-[3rem] leading-[0.95] sm:text-7xl lg:text-[6.5rem]">{about.title}</h1>
            {about.intro ? <p className="mt-8 max-w-3xl font-serif text-[1.35rem] leading-snug text-ink-2 md:text-[1.75rem]">{about.intro}</p> : null}
          </div>
          {portrait ? (
            <figure className="md:col-span-4">
              <Image
                src={portrait.url}
                alt={portrait.alt || general.authorName}
                width={portrait.width ?? 900}
                height={portrait.height ?? 1125}
                sizes="(min-width: 768px) 30vw, 100vw"
                preload
                className="aspect-[4/5] w-full object-cover grayscale"
              />
              {portrait.caption ? <figcaption className="mt-2 text-xs text-muted">{portrait.caption}</figcaption> : null}
            </figure>
          ) : null}
        </div>
      </header>

      <div className="container-page mt-12 border-t border-ink pt-12 md:mt-16">
        {hasContent ? (
          <RichContent doc={about.content} media={media} />
        ) : (
          <p className="mx-auto max-w-[var(--measure)] font-serif text-xl text-muted">{general.description}</p>
        )}
        {social.links.length ? (
          <div className="mx-auto mt-14 max-w-[var(--measure)] border-t border-rule-soft pt-6">
            <h2 className="label mb-4 text-muted">Find me elsewhere</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {social.links.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer me" className="label link-underline">
                    {SOCIAL_LABELS[s.platform]} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {about.faq.length ? (
        <div className="container-page mt-20 scroll-mt-24 md:mt-28" id="questions">
          <Faq title={about.faqTitle} items={about.faq} />
        </div>
      ) : null}
    </article>
  );
}
