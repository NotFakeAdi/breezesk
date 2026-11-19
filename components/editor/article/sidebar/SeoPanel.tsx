"use client";

import { useId, useState } from "react";
import { cx, Field, Input, Textarea } from "@/components/admin/ui";
import { summarise } from "@/lib/content/text";
import type { MediaItem } from "@/lib/media/service";
import { CANONICAL_RE, type Meta } from "../model";
import { ImageField } from "./ImageField";

const TITLE_IDEAL = 60;
const DESCRIPTION_IDEAL = 155;

function Counter({ value, ideal, max }: { value: number; ideal: number; max: number }) {
  return (
    <span className={cx("tabular", value > ideal ? "text-accent" : "text-muted")} title={`Search engines usually show about ${ideal} characters (max ${max}).`}>
      {value}/{ideal}
    </span>
  );
}

export function SeoPanel({
  meta,
  update,
  siteUrl,
  bodyText,
  media,
  onMediaPicked,
}: {
  meta: Meta;
  update: (patch: Partial<Meta>) => void;
  siteUrl: string;
  bodyText: string;
  media: Record<string, MediaItem>;
  onMediaPicked: (item: MediaItem) => void;
}) {
  const id = useId();
  // Canonical URL is only committed to the article state when valid (or empty),
  // so an address that is still being typed can never block saving.
  const [canonical, setCanonical] = useState(meta.canonicalUrl);
  const [canonicalTouched, setCanonicalTouched] = useState(false);
  const canonicalValid = canonical.trim() === "" || CANONICAL_RE.test(canonical.trim());

  let host = siteUrl;
  try {
    host = new URL(siteUrl).host;
  } catch {
    /* keep raw */
  }
  const previewTitle = (meta.seoTitle || meta.title || "Untitled").trim();
  const previewDescription = (meta.seoDescription || meta.excerpt || summarise(bodyText, DESCRIPTION_IDEAL)).trim();

  return (
    <div className="space-y-7">
      <section aria-label="Search result preview" className="border border-rule-soft p-4">
        <p className="label mb-3 text-muted">Search preview</p>
        <p className="truncate font-sans text-xs text-ink-2">
          {host} › articles › {meta.slug || "…"}
        </p>
        <p className="mt-1 line-clamp-2 font-sans text-[1.0625rem] leading-snug text-ink underline decoration-rule-soft underline-offset-2">
          {previewTitle.length > TITLE_IDEAL ? `${previewTitle.slice(0, TITLE_IDEAL - 1)}…` : previewTitle}
        </p>
        <p className="mt-1 line-clamp-3 font-sans text-[0.8125rem] leading-snug text-ink-2">
          {previewDescription || <span className="text-muted">Add a description, a standfirst or some body text.</span>}
        </p>
      </section>

      <Field
        label="SEO title"
        htmlFor={`${id}-title`}
        aside={<Counter value={meta.seoTitle.length} ideal={TITLE_IDEAL} max={120} />}
        hint="Defaults to the headline."
      >
        <Input
          id={`${id}-title`}
          value={meta.seoTitle}
          maxLength={120}
          placeholder={meta.title || "Headline"}
          onChange={(e) => update({ seoTitle: e.target.value })}
        />
      </Field>

      <Field
        label="Meta description"
        htmlFor={`${id}-description`}
        aside={<Counter value={meta.seoDescription.length} ideal={DESCRIPTION_IDEAL} max={320} />}
        hint="Defaults to the standfirst."
      >
        <Textarea
          id={`${id}-description`}
          value={meta.seoDescription}
          maxLength={320}
          rows={4}
          placeholder={meta.excerpt || "A one or two sentence summary for search results"}
          onChange={(e) => update({ seoDescription: e.target.value })}
        />
      </Field>

      <ImageField
        label="Social image"
        pickerTitle="Choose a social sharing image"
        mediaId={meta.ogImageId}
        item={meta.ogImageId ? media[meta.ogImageId] : undefined}
        aspect="aspect-[1200/630]"
        onChange={(item) => {
          if (item) onMediaPicked(item);
          update({ ogImageId: item?.id ?? null });
        }}
        hint="Used when the article is shared. Defaults to the cover image. Ideal size 1200×630."
      />

      <Field
        label="Canonical URL"
        htmlFor={`${id}-canonical`}
        error={canonicalTouched && !canonicalValid ? "Use a full https:// address." : null}
        hint="Only if this article was first published elsewhere."
      >
        <Input
          id={`${id}-canonical`}
          type="url"
          inputMode="url"
          value={canonical}
          maxLength={500}
          placeholder="https://…"
          aria-invalid={(canonicalTouched && !canonicalValid) || undefined}
          onChange={(e) => {
            const v = e.target.value;
            setCanonical(v);
            const trimmed = v.trim();
            if (trimmed === "" || CANONICAL_RE.test(trimmed)) update({ canonicalUrl: trimmed });
          }}
          onBlur={() => setCanonicalTouched(true)}
        />
      </Field>
    </div>
  );
}
