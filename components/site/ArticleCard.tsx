import Image from "next/image";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { ArticleCard as Card } from "@/lib/public/queries";
import { TwoTone } from "./TwoTone";

/**
 * Article teasers. Variants:
 *  - grid:    image above, for the three-column editorial grid
 *  - lead:    the featured story, split image/text, oversized headline
 *  - row:     text-only numbered index row
 *  - compact: small text + thumbnail, for related reading
 */

export function Cover({
  card,
  sizes,
  className = "",
  aspect = "aspect-[4/3]",
  preload = false,
}: {
  card: Card;
  sizes: string;
  className?: string;
  aspect?: string;
  preload?: boolean;
}) {
  if (!card.cover) {
    // Typographic stand-in when an article has no cover image.
    return (
      <div className={`relative ${aspect} overflow-hidden bg-paper-2 ${className}`} aria-hidden>
        <span className="absolute -bottom-[0.18em] right-3 font-serif voice-italic text-[9rem] leading-none text-ink/[0.07] md:text-[11rem]">
          {card.title.trim().charAt(0) || "B"}
        </span>
        {card.category ? <span className="label absolute left-4 top-4 text-muted">{card.category.name}</span> : null}
      </div>
    );
  }
  return (
    <div className={`img-zoom relative ${aspect} overflow-hidden bg-paper-2 ${className}`}>
      <Image
        src={card.cover.url}
        alt={card.cover.alt}
        fill
        sizes={sizes}
        className="object-cover"
        placeholder={card.cover.blurDataUrl ? "blur" : "empty"}
        blurDataURL={card.cover.blurDataUrl ?? undefined}
        preload={preload}
      />
    </div>
  );
}

function Kicker({ card }: { card: Card }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {card.category ? (
        <Link href={`/category/${card.category.slug}`} className="label text-accent hover:text-ink">
          {card.category.name}
        </Link>
      ) : null}
      {card.category ? <span aria-hidden className="h-2.5 w-px bg-rule-soft" /> : null}
      <span className="meta">{card.readingMinutes} min read</span>
    </p>
  );
}

export function ArticleCard({
  card,
  variant = "grid",
  index,
  sizes,
  preload,
}: {
  card: Card;
  variant?: "grid" | "lead" | "row" | "compact";
  index?: number;
  sizes?: string;
  preload?: boolean;
}) {
  const href = `/articles/${card.slug}`;

  if (variant === "lead") {
    // Image left, text right. The text column runs the full height of the
    // image — kicker at the top, headline and summary in the middle, date and
    // a read link along the bottom — so there is no empty block beside it.
    return (
      <article className="group grid gap-6 md:grid-cols-12 md:gap-10">
        {/* The column keeps a 3:2 shape at least, and stretches when the text runs taller; the picture fills it exactly. */}
        <Link href={href} className="relative block md:col-span-7 md:aspect-[3/2] md:w-full md:self-stretch" tabIndex={-1} aria-hidden>
          <Cover card={card} sizes="(min-width: 768px) 58vw, 100vw" aspect="aspect-[4/3] md:aspect-auto" className="md:absolute md:inset-0" preload={preload} />
        </Link>
        <div className="flex flex-col md:col-span-5 md:border-y md:border-ink md:py-5">
          <Kicker card={card} />
          <div className="md:my-auto md:py-6">
            <h2 className="headline mt-4 text-balance text-[2.4rem] leading-[1.0] sm:text-5xl md:mt-0 md:text-[2.6rem] lg:text-[3.4rem] xl:text-[3.9rem]">
              <Link href={href} className="decoration-1 underline-offset-[0.12em] group-hover:underline">
                {card.title}
              </Link>
            </h2>
            {card.excerpt ? (
              <p className="mt-5 line-clamp-4 max-w-xl font-serif text-[1.1rem] leading-relaxed text-ink-2 md:text-[1.15rem] xl:text-[1.25rem]">
                {card.excerpt}
              </p>
            ) : null}
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-rule-soft pt-4 md:mt-0">
            <time dateTime={card.publishedAt} className="meta">
              {formatDate(card.publishedAt)}
            </time>
            <Link href={href} className="label text-ink transition-colors hover:text-accent" tabIndex={-1} aria-hidden>
              Read the piece →
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (variant === "row") {
    return (
      <article className="scroll-reveal group grid grid-cols-[2.25rem_1fr] gap-x-4 border-b border-rule-soft py-5 md:grid-cols-[3.5rem_1fr_11rem_7rem] md:items-baseline md:gap-x-6">
        <span className="meta tabular pt-1 text-ink">{String(index ?? 0).padStart(2, "0")}</span>
        <h3 className="headline text-[1.45rem] leading-[1.12] md:text-[1.8rem]">
          <Link href={href} className="decoration-1 underline-offset-[0.14em] group-hover:underline">
            {card.title}
          </Link>
        </h3>
        <p className="col-start-2 mt-2 md:col-start-auto md:mt-0">
          {card.category ? (
            <Link href={`/category/${card.category.slug}`} className="label text-muted hover:text-ink">
              {card.category.name}
            </Link>
          ) : null}
        </p>
        <p className="meta col-start-2 mt-1 md:col-start-auto md:mt-0 md:text-right">
          <time dateTime={card.publishedAt}>{formatDate(card.publishedAt, "short")}</time>
        </p>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <article className="group grid grid-cols-[1fr_6.5rem] gap-4">
        <div className="min-w-0">
          <Kicker card={card} />
          <h3 className="headline mt-2 text-[1.3rem] leading-[1.12]">
            <Link href={href} className="decoration-1 underline-offset-[0.14em] group-hover:underline">
              {card.title}
            </Link>
          </h3>
        </div>
        <Link href={href} tabIndex={-1} aria-hidden>
          <Cover card={card} sizes="104px" aspect="aspect-square" />
        </Link>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col">
      <Link href={href} tabIndex={-1} aria-hidden>
        <Cover card={card} sizes={sizes ?? "(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"} preload={preload} />
      </Link>
      <div className="mt-4">
        <Kicker card={card} />
      </div>
      <h3 className="headline mt-3 text-[1.6rem] leading-[1.08] md:text-[1.75rem]">
        <Link href={href} className="decoration-1 underline-offset-[0.14em] group-hover:underline">
          {card.title}
        </Link>
      </h3>
      {card.excerpt ? <p className="mt-3 line-clamp-3 font-serif text-[1.05rem] leading-relaxed text-ink-2">{card.excerpt}</p> : null}
      <p className="meta mt-4">
        <time dateTime={card.publishedAt}>{formatDate(card.publishedAt)}</time>
      </p>
    </article>
  );
}

/** Three-column editorial grid with hairline column rules. */
export function ArticleGrid({ cards }: { cards: Card[] }) {
  return (
    <div className="editorial-grid">
      {cards.map((card) => (
        <div key={card.id} className="scroll-reveal">
          <ArticleCard card={card} />
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({ title, href, linkLabel = "View all", count }: { title: string; href?: string; linkLabel?: string; count?: number }) {
  return (
    <div className="scroll-reveal mb-8 flex items-end justify-between gap-4 border-b border-ink pb-3 md:mb-10">
      <h2 className="label text-ink">
        <TwoTone as="span" text={title} />
        {typeof count === "number" ? <sup className="meta ml-1.5 align-super text-muted">{count}</sup> : null}
      </h2>
      {href ? (
        <Link href={href} className="label link-underline text-ink-2 hover:text-ink">
          {linkLabel} →
        </Link>
      ) : null}
    </div>
  );
}
