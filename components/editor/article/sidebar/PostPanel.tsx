"use client";

import { useId } from "react";
import { Checkbox, Field, Select } from "@/components/admin/ui";
import { ARTICLE_LAYOUTS, LAYOUT_LABELS } from "@/lib/articles/schema";
import type { MediaItem } from "@/lib/media/service";
import { slugify } from "@/lib/slug";
import { isCommitted, type ArticleInfo, type Meta, type Taxonomy, type TaxonomyItem } from "../model";
import { ImageField } from "./ImageField";
import { TagInput } from "./TagInput";

/** Lowercase, hyphens for spaces, drop anything else — but keep a trailing hyphen while typing. */
function normalizeSlugInput(v: string) {
  return v
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, 80);
}

export function PostPanel({
  meta,
  update,
  info,
  slugAuto,
  setSlugAuto,
  onSlugFocusChange,
  taxonomy,
  onCreateTag,
  media,
  onMediaPicked,
}: {
  meta: Meta;
  update: (patch: Partial<Meta>) => void;
  info: ArticleInfo;
  slugAuto: boolean;
  setSlugAuto: (auto: boolean) => void;
  /** Lets the editor hold back the server's cleaned-up slug while you're typing in the field. */
  onSlugFocusChange?: (focused: boolean) => void;
  taxonomy: Taxonomy;
  onCreateTag: (name: string) => Promise<TaxonomyItem | null>;
  media: Record<string, MediaItem>;
  onMediaPicked: (item: MediaItem) => void;
}) {
  const id = useId();
  const committed = isCommitted(info.status);
  const liveNote = committed ? " Applies to readers when you update the live article." : "";

  return (
    <div className="space-y-7">
      <Field
        label="URL"
        htmlFor={`${id}-slug`}
        aside={slugAuto ? "follows title" : undefined}
        hint={
          committed
            ? "Changing the URL of a live article keeps the old address redirecting."
            : slugAuto
              ? "Follows the title until you edit it."
              : null
        }
      >
        <div className="flex h-10 items-stretch border border-rule-soft bg-paper focus-within:border-ink">
          <span className="flex items-center border-r border-rule-soft bg-paper-2 px-2 font-mono text-[0.6875rem] text-muted">/articles/</span>
          <input
            id={`${id}-slug`}
            value={meta.slug}
            maxLength={80}
            spellCheck={false}
            autoCapitalize="none"
            onChange={(e) => {
              setSlugAuto(false);
              update({ slug: normalizeSlugInput(e.target.value) });
            }}
            onFocus={() => onSlugFocusChange?.(true)}
            onBlur={() => {
              const clean = slugify(meta.slug) || slugify(meta.title);
              if (clean !== meta.slug) update({ slug: clean });
              onSlugFocusChange?.(false);
            }}
            className="min-w-0 flex-1 bg-transparent px-2 font-mono text-[0.8125rem] text-ink focus:outline-none"
          />
        </div>
        {!slugAuto && meta.title && slugify(meta.title) !== meta.slug ? (
          <button
            type="button"
            onClick={() => {
              if (!committed) setSlugAuto(true);
              update({ slug: slugify(meta.title) });
            }}
            className="mt-1.5 font-sans text-[0.8125rem] text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink"
          >
            Generate from title
          </button>
        ) : null}
      </Field>

      <Field label="Category" htmlFor={`${id}-category`}>
        <Select
          id={`${id}-category`}
          value={meta.categoryId ?? ""}
          onChange={(e) => update({ categoryId: e.target.value || null })}
        >
          <option value="">No category</option>
          {taxonomy.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>

      <TagInput allTags={taxonomy.tags} value={meta.tagIds} onChange={(tagIds) => update({ tagIds })} onCreate={onCreateTag} />

      <ImageField
        label="Cover image"
        pickerTitle="Choose a cover image"
        mediaId={meta.coverImageId}
        item={meta.coverImageId ? media[meta.coverImageId] : undefined}
        onChange={(item) => {
          if (item) onMediaPicked(item);
          update({ coverImageId: item?.id ?? null });
        }}
        hint="Shown at the top of the article and in listings."
      />

      <Field label="Layout" htmlFor={`${id}-layout`} hint={LAYOUT_LABELS[meta.layout].description}>
        <Select id={`${id}-layout`} value={meta.layout} onChange={(e) => update({ layout: e.target.value as Meta["layout"] })}>
          {ARTICLE_LAYOUTS.map((l) => (
            <option key={l} value={l}>
              {LAYOUT_LABELS[l].label}
            </option>
          ))}
        </Select>
      </Field>

      <div className="space-y-4 border-t border-rule-soft pt-5">
        <Checkbox
          label="Featured"
          description={`Eligible for featured spots on the homepage.${liveNote}`}
          checked={meta.featured}
          onChange={(e) => update({ featured: e.target.checked })}
        />
        <Checkbox
          label="Table of contents"
          description="Show a contents list built from the headings."
          checked={meta.showToc}
          onChange={(e) => update({ showToc: e.target.checked })}
        />
      </div>
    </div>
  );
}
