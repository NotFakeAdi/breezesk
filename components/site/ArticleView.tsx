import Image from "next/image";
import Link from "next/link";
import { RichContent } from "@/components/content/RichContent";
import { headingIds } from "@/lib/content/toc";
import { formatDate } from "@/lib/format";
import type { ArticleCard as Card, ArticleDetail } from "@/lib/public/queries";
import { absoluteUrl } from "@/lib/public/site";
import { ArticleCard, SectionHeading } from "./ArticleCard";
import { ReadingProgress, TableOfContents } from "./client";
import { ShareLinks } from "./ShareLinks";

/**
 * The reading experience. Shared by the public article route and the
 * admin-only preview so what you preview is exactly what readers get.
 */
export function ArticleView({
  article,
  related,
  showProgress,
  siteName,
}: {
  article: ArticleDetail;
  related: Card[];
  showProgress: boolean;
  siteName: string;
}) {
  const url = absoluteUrl(`/articles/${article.slug}`);
  const { items: toc } = headingIds(article.content);
  const showToc = article.showToc && toc.length >= 3;
  const layout = article.layout;
  const updated =
    article.revisedAt && new Date(article.revisedAt).getTime() - new Date(article.publishedAt).getTime() > 86_400_000
      ? article.revisedAt
      : null;

  const kicker = (
    <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 data-[align=left]:justify-start" data-align={layout === "feature" ? "left" : "center"}>
      {article.category ? (
        <Link href={`/category/${article.category.slug}`} className="label text-accent hover:text-ink">
          {article.category.name}
        </Link>
      ) : null}
      {article.category ? <span aria-hidden className="h-2.5 w-px bg-rule-soft" /> : null}
      <span className="meta">{article.readingMinutes} min read</span>
    </p>
  );

  const byline = (
    <div
      className={`meta flex flex-wrap items-center gap-x-4 gap-y-1 ${layout === "feature" ? "" : "justify-center"}`}
    >
      {article.authorName ? <span className="text-ink">By {article.authorName}</span> : null}
      <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
      {updated ? (
        <span>
          Updated <time dateTime={updated}>{formatDate(updated)}</time>
        </span>
      ) : null}
    </div>
  );

  const cover = article.cover ? (
    <figure>
      <div className={`relative overflow-hidden bg-paper-2 ${layout === "feature" ? "h-[62vh] min-h-80 md:h-[78vh]" : "aspect-[16/10]"}`}>
        <Image
          src={article.cover.url}
          alt={article.cover.alt}
          fill
          preload
          sizes={layout === "feature" ? "100vw" : "(min-width: 1280px) 72rem, 100vw"}
          quality={85}
          className="object-cover"
          placeholder={article.cover.blurDataUrl ? "blur" : "empty"}
          blurDataURL={article.cover.blurDataUrl ?? undefined}
        />
      </div>
      {article.cover.caption || article.cover.credit ? (
        <figcaption className={`mt-3 text-[0.8rem] text-muted ${layout === "feature" ? "container-page" : ""}`}>
          {article.cover.caption}
          {article.cover.credit ? <span className="meta ml-2">{article.cover.credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  ) : null;

  return (
    <article className="pb-8">
      {showProgress ? <ReadingProgress /> : null}

      {layout === "feature" ? (
        <header>
          {cover}
          <div className="container-page mt-8 grid gap-6 md:mt-12 lg:grid-cols-12">
            <div className="lg:col-span-10">
              {kicker}
              <h1 className="headline mt-5 text-[2.75rem] leading-[0.98] sm:text-6xl lg:text-[5.75rem]">{article.title}</h1>
            </div>
            {article.excerpt ? (
              <p className="max-w-3xl font-serif text-[1.3rem] leading-snug text-ink-2 md:text-[1.6rem] lg:col-span-8">
                {article.excerpt}
              </p>
            ) : null}
            <div className="border-t border-ink pt-4 lg:col-span-12">{byline}</div>
          </div>
        </header>
      ) : (
        <header className="container-page pt-12 text-center md:pt-20">
          {kicker}
          <h1
            className={`headline mx-auto mt-6 max-w-5xl ${
              layout === "essay" ? "text-[2.6rem] italic sm:text-6xl lg:text-[5rem]" : "text-[2.6rem] sm:text-6xl lg:text-[4.75rem]"
            }`}
          >
            {article.title}
          </h1>
          {article.excerpt ? (
            <p className="mx-auto mt-6 max-w-2xl font-serif text-[1.25rem] leading-snug text-ink-2 md:text-[1.5rem]">{article.excerpt}</p>
          ) : null}
          <div className="mx-auto mt-8 max-w-3xl border-y border-rule-soft py-3">{byline}</div>
          {layout === "standard" && cover ? <div className="mx-auto mt-10 max-w-6xl text-left md:mt-14">{cover}</div> : null}
        </header>
      )}

      <div className={`container-page mt-12 md:mt-16 ${showToc ? "xl:grid xl:grid-cols-[14rem_minmax(0,1fr)_14rem] xl:gap-10" : ""}`}>
        {showToc ? (
          <aside className="hidden xl:block">
            <div className="sticky top-28">
              <TableOfContents items={toc} />
            </div>
          </aside>
        ) : null}
        <div className="min-w-0">
          {showToc ? (
            <details className="mx-auto mb-10 max-w-[var(--measure)] border-y border-rule-soft py-3 xl:hidden">
              <summary className="label cursor-pointer">In this article</summary>
              <ol className="mt-3 space-y-2">
                {toc.map((t) => (
                  <li key={t.id} className={t.level > 2 ? "pl-4" : ""}>
                    <a href={`#${t.id}`} className="text-sm text-ink-2 hover:text-ink">
                      {t.text}
                    </a>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
          <RichContent doc={article.content} media={article.media} dropCap={layout === "essay"} />

          <footer className="mx-auto mt-16 max-w-[var(--measure)] space-y-6 border-t border-ink pt-6">
            {article.tags.length ? (
              <ul className="flex flex-wrap gap-2" aria-label="Tags">
                {article.tags.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tag/${t.slug}`} className="meta inline-block border border-rule-soft px-2.5 py-1.5 text-ink hover:border-ink">
                      #{t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <ShareLinks url={url} title={article.title} />
            <p className="text-sm text-muted">
              Published in {siteName}
              {article.category ? (
                <>
                  {" "}
                  under{" "}
                  <Link href={`/category/${article.category.slug}`} className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
                    {article.category.name}
                  </Link>
                </>
              ) : null}
              .{" "}
              <Link href="/about" className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
                About the author
              </Link>
            </p>
          </footer>
        </div>
        {showToc ? <div className="hidden xl:block" /> : null}
      </div>

      {related.length ? (
        <section className="container-page mt-24 md:mt-32" aria-label="Further reading">
          <SectionHeading title="Further reading" href={article.category ? `/category/${article.category.slug}` : "/archive"} linkLabel="More" />
          <div className="editorial-grid">
            {related.map((card) => (
              <div key={card.id}>
                <ArticleCard card={card} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
