"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, Checkbox, ConfirmDialog, cx, Dialog, Field, Input, Notice, Select, Textarea } from "@/components/admin/ui";
import type { AdminSection, ArticleRef, CategoryOption } from "@/lib/admin/homepage";
import { addSectionAction, updateSectionAction } from "@/lib/admin/homepage-actions";
import {
  parseSectionConfig,
  SECTION_META,
  SECTION_SCHEMAS,
  type SectionConfig,
  type SectionType,
} from "@/lib/homepage/schema";
import { ArticlePicker, articleMeta } from "./article-picker";
import { collectIssues } from "./issues";

export type SectionDialogTarget =
  | { mode: "create"; type: SectionType }
  | { mode: "edit"; section: AdminSection & { type: SectionType } };

const MAX_COLLECTION = 12;
const TITLE_MAX = 120;

function range(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/**
 * Create or edit one homepage section: a heading plus the controls for that
 * section type. Validates against SECTION_SCHEMAS before saving; the server
 * validates again and checks that referenced articles/categories exist.
 */
export function SectionDialog({
  target,
  categories,
  articles,
  onClose,
  onSaved,
}: {
  target: SectionDialogTarget;
  categories: CategoryOption[];
  articles: Record<string, ArticleRef>;
  onClose: () => void;
  onSaved: (result: { sections: AdminSection[]; picked: ArticleRef[]; createdId?: string }) => void;
}) {
  const toast = useToast();
  const formId = useId();
  const type = target.mode === "create" ? target.type : target.section.type;
  const meta = SECTION_META[type];

  const [initial] = useState(() => ({
    title: target.mode === "create" ? meta.defaultTitle : target.section.title,
    config: parseSectionConfig(type, target.mode === "create" ? {} : target.section.config) as Record<string, unknown>,
  }));
  const [title, setTitle] = useState(initial.title);
  const [config, setConfig] = useState<Record<string, unknown>>(initial.config);
  const [featuredPick, setFeaturedPick] = useState(() => typeof initial.config.articleId === "string");
  const [picked, setPicked] = useState<Record<string, ArticleRef>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, startSaving] = useTransition();

  const known = { ...articles, ...picked };
  const dirty = title !== initial.title || JSON.stringify(config) !== JSON.stringify(initial.config);

  const parsed = SECTION_SCHEMAS[type].safeParse(config);
  const errors = collectIssues(parsed.success ? null : parsed.error);
  if (title.trim().length > TITLE_MAX) errors.title = `Keep the heading to ${TITLE_MAX} characters or fewer.`;
  if (type === "category" && !config.categoryId) errors.categoryId = "Choose the category to feature.";
  if (type === "featured" && featuredPick && !config.articleId)
    errors.articleId = "Choose an article, or switch back to the automatic choice.";
  const hasErrors = Object.keys(errors).length > 0;
  const visible = (key: string) => (showErrors ? (errors[key] ?? null) : null);

  const set = (patch: Record<string, unknown>) => setConfig((c) => ({ ...c, ...patch }));
  const remember = (article: ArticleRef) => setPicked((p) => ({ ...p, [article.id]: article }));

  function requestClose() {
    if (saving) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (hasErrors || !parsed.success) {
      toast.show("Check the highlighted fields.", "error");
      return;
    }
    const payload = { title: title.trim(), config: parsed.data as Record<string, unknown> };
    startSaving(async () => {
      const pickedList = Object.values(picked);
      if (target.mode === "create") {
        const res = await addSectionAction({ type, ...payload });
        if (!res.ok) return toast.show(res.error, "error");
        toast.show(`${meta.label} added`, "success");
        onSaved({ sections: res.data.sections, picked: pickedList, createdId: res.data.id });
      } else {
        const res = await updateSectionAction({ id: target.section.id, ...payload });
        if (!res.ok) return toast.show(res.error, "error");
        toast.show(`${meta.label} saved`, "success");
        onSaved({ sections: res.data, picked: pickedList });
      }
    });
  }

  return (
    <>
      <Dialog
        open
        onClose={requestClose}
        size="lg"
        title={target.mode === "create" ? `Add: ${meta.label}` : `Edit: ${meta.label}`}
        description={meta.description}
        footer={
          <>
            {dirty ? (
              <span className="mr-auto flex items-center gap-2 self-center text-sm" aria-live="polite">
                <span aria-hidden className="inline-block size-2 bg-accent" />
                Unsaved changes
              </span>
            ) : null}
            <Button variant="ghost" onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving}>
              {target.mode === "create" ? "Add section" : "Save section"}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} noValidate className="space-y-6">
          <Field
            label="Heading"
            htmlFor={`${formId}-title`}
            aside={`${title.trim().length}/${TITLE_MAX}`}
            error={visible("title")}
            hint={
              meta.defaultTitle
                ? `Shown above the section. Default: “${meta.defaultTitle}”. A second sentence is set in grey.`
                : "This section normally has no heading; leave it empty unless you want one."
            }
          >
            <Input
              id={`${formId}-title`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!visible("title") || undefined}
              autoComplete="off"
            />
          </Field>

          <div className="border-t border-rule-soft pt-6">
            <TypeFields
              type={type}
              formId={formId}
              config={config}
              set={set}
              visible={visible}
              categories={categories}
              known={known}
              remember={remember}
              featuredPick={featuredPick}
              setFeaturedPick={(pick) => {
                setFeaturedPick(pick);
                if (!pick) set({ articleId: null });
              }}
            />
          </div>
        </form>
      </Dialog>
      <ConfirmDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        title="Discard changes to this section?"
        description="Your edits to this section have not been saved and will be lost."
        confirmLabel="Discard changes"
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Per-type controls                                                  */
/* ------------------------------------------------------------------ */

type FieldsProps = {
  type: SectionType;
  formId: string;
  config: Record<string, unknown>;
  set: (patch: Record<string, unknown>) => void;
  visible: (key: string) => string | null;
  categories: CategoryOption[];
  known: Record<string, ArticleRef>;
  remember: (article: ArticleRef) => void;
  featuredPick: boolean;
  setFeaturedPick: (pick: boolean) => void;
};

function TypeFields(props: FieldsProps) {
  const { type, formId, config, set, visible, categories } = props;
  const id = (name: string) => `${formId}-${name}`;

  switch (type) {
    case "masthead": {
      const c = config as SectionConfig<"masthead">;
      const hero = c.style === "hero";
      return (
        <div className="space-y-5">
          <Field label="Style" htmlFor={id("style")} error={visible("style")}>
            <Select id={id("style")} value={c.style} onChange={(e) => set({ style: e.target.value })}>
              <option value="hero">Hero: large headline over the golden-ratio digits</option>
              <option value="wordmark">Wordmark: the oversized name</option>
            </Select>
          </Field>
          {hero ? (
            <Field
              label="Headline"
              htmlFor={id("headline")}
              aside={`${c.headline.trim().length}/160`}
              error={visible("headline")}
              hint="Wrap words in *asterisks* to set them in the accent colour, e.g. “Markets, ideas and *the examined life.*” Empty uses your tagline."
            >
              <Input id={id("headline")} value={c.headline} onChange={(e) => set({ headline: e.target.value })} />
            </Field>
          ) : null}
          <Field
            label={hero ? "Line beneath the headline" : "Introduction"}
            htmlFor={id("intro")}
            aside={`${c.intro.trim().length}/400`}
            error={visible("intro")}
            hint={hero ? "A sentence or two. Empty uses your site description." : "A sentence or two beneath the wordmark. Empty uses your tagline."}
          >
            <Textarea id={id("intro")} rows={3} value={c.intro} onChange={(e) => set({ intro: e.target.value })} />
          </Field>
          <Checkbox
            label="Show the issue line"
            description={hero ? "A small pill with the volume, issue number and last update." : "A small line of issue details above the wordmark."}
            checked={c.showIssueLine}
            onChange={(e) => set({ showIssueLine: e.target.checked })}
          />
        </div>
      );
    }

    case "categories":
      return (
        <Notice>
          This section is no longer shown on the homepage: the header already lists every section, so it only
          repeated it. You can delete it from the list.
        </Notice>
      );

    case "featured":
      return <FeaturedFields {...props} />;

    case "grid": {
      const c = config as SectionConfig<"grid">;
      return (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Number of articles" htmlFor={id("count")} error={visible("count")} hint="Three per row on wide screens.">
            <Select id={id("count")} value={String(c.count)} onChange={(e) => set({ count: Number(e.target.value) })}>
              {range(3, 12).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <CategorySelect
            id={id("category")}
            label="From category"
            categories={categories}
            value={c.categoryId}
            onChange={(categoryId) => set({ categoryId })}
            allowAll
            error={visible("categoryId")}
          />
        </div>
      );
    }

    case "list": {
      const c = config as SectionConfig<"list">;
      return (
        <Field label="Number of articles" htmlFor={id("count")} error={visible("count")} className="max-w-xs">
          <Select id={id("count")} value={String(c.count)} onChange={(e) => set({ count: Number(e.target.value) })}>
            {range(3, 20).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </Field>
      );
    }

    case "collection":
      return <CollectionFields {...props} />;

    case "category": {
      const c = config as SectionConfig<"category">;
      return (
        <div className="grid gap-5 sm:grid-cols-2">
          <CategorySelect
            id={id("category")}
            label="Category"
            categories={categories}
            value={c.categoryId}
            onChange={(categoryId) => set({ categoryId })}
            error={visible("categoryId")}
          />
          <Field label="Number of articles" htmlFor={id("count")} error={visible("count")}>
            <Select id={id("count")} value={String(c.count)} onChange={(e) => set({ count: Number(e.target.value) })}>
              {range(2, 8).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      );
    }

    case "quote": {
      const c = config as SectionConfig<"quote">;
      return (
        <div className="space-y-5">
          <Field label="Quote" htmlFor={id("text")} aside={`${c.text.trim().length}/500`} error={visible("text")}>
            <Textarea
              id={id("text")}
              rows={4}
              value={c.text}
              onChange={(e) => set({ text: e.target.value })}
              className="font-serif text-base"
            />
          </Field>
          <Field
            label="Attribution"
            htmlFor={id("attribution")}
            aside={`${c.attribution.trim().length}/120`}
            error={visible("attribution")}
            hint="Who said it. Leave empty for none."
          >
            <Input id={id("attribution")} value={c.attribution} onChange={(e) => set({ attribution: e.target.value })} />
          </Field>
        </div>
      );
    }

    case "about": {
      const c = config as SectionConfig<"about">;
      return (
        <div className="space-y-5">
          <Field
            label="Text"
            htmlFor={id("text")}
            aside={`${c.text.trim().length}/800`}
            error={visible("text")}
            hint="A short introduction to you and the magazine."
          >
            <Textarea id={id("text")} rows={5} value={c.text} onChange={(e) => set({ text: e.target.value })} />
          </Field>
          <Field
            label="Link label"
            htmlFor={id("linkLabel")}
            aside={`${c.linkLabel.trim().length}/40`}
            error={visible("linkLabel")}
            hint="Text of the link to the About page."
          >
            <Input id={id("linkLabel")} value={c.linkLabel} onChange={(e) => set({ linkLabel: e.target.value })} />
          </Field>
        </div>
      );
    }

    case "ticker": {
      const c = config as SectionConfig<"ticker">;
      return (
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Show" htmlFor={id("source")} error={visible("source")}>
              <Select id={id("source")} value={c.source} onChange={(e) => set({ source: e.target.value })}>
                <option value="both">Sections, then popular tags</option>
                <option value="categories">Sections only</option>
                <option value="tags">Popular tags only</option>
              </Select>
            </Field>
            <Field label="Number of topics" htmlFor={id("count")} error={visible("count")} hint="The most-used tags come first.">
              <Select id={id("count")} value={String(c.count)} onChange={(e) => set({ count: Number(e.target.value) })}>
                {[4, 6, 8, 10, 12, 16, 20, 24, 30, 40].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Notice>
            The heading, if you set one, appears as a small label at the start of the tape. Readers can pause it, and it stays
            still for anyone who has asked their device for reduced motion.
          </Notice>
        </div>
      );
    }

    case "numbers": {
      const c = config as SectionConfig<"numbers">;
      return (
        <div className="space-y-5">
          <Field
            label="Introduction"
            htmlFor={id("intro")}
            aside={`${c.intro.trim().length}/240`}
            error={visible("intro")}
            hint="Optional. A line beside the heading."
          >
            <Textarea id={id("intro")} rows={2} value={c.intro} onChange={(e) => set({ intro: e.target.value })} />
          </Field>
          <Notice>
            The figures are counted from your published articles (stories, sections in use, words written and reading time)
            and count up as the reader scrolls to them. The section is hidden until something is published.
          </Notice>
        </div>
      );
    }

    case "statement": {
      const c = config as SectionConfig<"statement">;
      return (
        <div className="space-y-5">
          <Field
            label="Statement"
            htmlFor={id("text")}
            aside={`${c.text.trim().length}/280`}
            error={visible("text")}
            hint="One or two short sentences. Set very large, so fewer words land harder."
          >
            <Textarea id={id("text")} rows={3} value={c.text} onChange={(e) => set({ text: e.target.value })} />
          </Field>
          <Field
            label="Kicker"
            htmlFor={id("kicker")}
            aside={`${c.kicker.trim().length}/60`}
            error={visible("kicker")}
            hint="A small label beside it, e.g. “The idea”."
          >
            <Input id={id("kicker")} value={c.kicker} onChange={(e) => set({ kicker: e.target.value })} />
          </Field>
        </div>
      );
    }

    case "popular": {
      const c = config as SectionConfig<"popular">;
      return (
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Number of articles" htmlFor={id("count")} error={visible("count")}>
              <Select id={id("count")} value={String(c.count)} onChange={(e) => set({ count: Number(e.target.value) })}>
                {range(3, 10).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Counting reads over" htmlFor={id("days")} error={visible("days")}>
              <Select id={id("days")} value={String(c.days)} onChange={(e) => set({ days: Number(e.target.value) })}>
                <option value="7">The last 7 days</option>
                <option value="30">The last 30 days</option>
                <option value="90">The last 90 days</option>
                <option value="365">The last year</option>
              </Select>
            </Field>
          </div>
          <Notice>
            Ranked by the cookieless view counts in Analytics. Read counts are not shown to readers, only the order. The section
            is hidden until there are reads in the period.
          </Notice>
        </div>
      );
    }

    case "faq": {
      const c = config as SectionConfig<"faq">;
      return (
        <div className="space-y-5">
          <Field
            label="Questions to show"
            htmlFor={id("count")}
            error={visible("count")}
            hint="If you have more, a link leads to the rest on the About page."
            className="max-w-xs"
          >
            <Select id={id("count")} value={String(c.count)} onChange={(e) => set({ count: Number(e.target.value) })}>
              {range(1, 20).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Field>
          <Notice>
            The questions and answers are written on Settings → About. Leave the heading empty to use the heading set there.
          </Notice>
        </div>
      );
    }

    case "follow": {
      const c = config as SectionConfig<"follow">;
      return (
        <div className="space-y-5">
          <Field
            label="Invitation"
            htmlFor={id("text")}
            aside={`${c.text.trim().length}/300`}
            error={visible("text")}
            hint="Leave empty for: “New pieces arrive in your feed reader as soon as they are published. No account, no inbox, no tracking.”"
          >
            <Textarea id={id("text")} rows={3} value={c.text} onChange={(e) => set({ text: e.target.value })} />
          </Field>
          <Checkbox
            label="Show my social links"
            description="Adds the links from Settings → Social beneath the RSS address."
            checked={c.showSocial}
            onChange={(e) => set({ showSocial: e.target.checked })}
          />
        </div>
      );
    }
  }
}

function CategorySelect({
  id,
  label,
  categories,
  value,
  onChange,
  allowAll,
  error,
}: {
  id: string;
  label: string;
  categories: CategoryOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  allowAll?: boolean;
  error: string | null;
}) {
  const missing = value && !categories.some((c) => c.id === value);
  return (
    <Field
      label={label}
      htmlFor={id}
      error={error}
      hint={categories.length ? undefined : "You have no categories yet. Create them on the Categories page."}
    >
      <Select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} aria-invalid={!!error || undefined}>
        <option value="">{allowAll ? "All categories" : "Choose a category…"}</option>
        {missing ? <option value={value}>(Deleted category)</option> : null}
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function FeaturedFields({ config, set, visible, known, remember, featuredPick, setFeaturedPick, formId }: FieldsProps) {
  const c = config as SectionConfig<"featured">;
  const chosen = c.articleId ? known[c.articleId] : null;
  const [changing, setChanging] = useState(false);
  const name = `${formId}-featured-mode`;
  return (
    <fieldset className="space-y-4">
      <legend className="label mb-3 text-ink">Lead article</legend>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="radio"
          name={name}
          className="mt-0.5 size-4 accent-ink"
          checked={!featuredPick}
          onChange={() => setFeaturedPick(false)}
        />
        <span>
          <span className="font-medium text-ink">Latest featured (automatic)</span>
          <span className="mt-0.5 block text-[0.8125rem] text-muted">
            The newest article marked “Featured”, or the newest article if none is.
          </span>
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="radio"
          name={name}
          className="mt-0.5 size-4 accent-ink"
          checked={featuredPick}
          onChange={() => setFeaturedPick(true)}
        />
        <span>
          <span className="font-medium text-ink">A specific article</span>
          <span className="mt-0.5 block text-[0.8125rem] text-muted">
            Pin one published article here until you change it.
          </span>
        </span>
      </label>

      {featuredPick ? (
        <div className="space-y-3 border-l border-ink pl-4">
          {c.articleId && !changing ? (
            <div className="flex items-start justify-between gap-4 border border-rule-soft p-3">
              <div className="min-w-0">
                <p className="font-serif text-lg leading-snug text-ink">
                  {chosen ? chosen.title || "Untitled" : "Unknown article"}
                </p>
                {chosen ? <p className="meta mt-1">{articleMeta(chosen)}</p> : null}
              </div>
              <Button size="sm" onClick={() => setChanging(true)}>
                Change
              </Button>
            </div>
          ) : (
            <ArticlePicker
              onPick={(article) => {
                remember(article);
                set({ articleId: article.id });
                setChanging(false);
              }}
              selectedIds={c.articleId ? [c.articleId] : []}
            />
          )}
          {visible("articleId") ? (
            <p className="text-[0.8125rem] text-danger" role="alert">
              {visible("articleId")}
            </p>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}

function CollectionFields({ config, set, visible, known, remember, formId }: FieldsProps) {
  const c = config as SectionConfig<"collection">;
  const ids = c.articleIds;
  const full = ids.length >= MAX_COLLECTION;

  const move = (index: number, delta: -1 | 1) => {
    const next = [...ids];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    set({ articleIds: next });
  };

  return (
    <div className="space-y-6">
      <Field
        label="Description"
        htmlFor={`${formId}-description`}
        aside={`${c.description.trim().length}/400`}
        error={visible("description")}
        hint="A line or two introducing the collection."
      >
        <Textarea
          id={`${formId}-description`}
          rows={3}
          value={c.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <p className="label text-ink">Articles in this collection</p>
          <span className="meta tabular">
            {ids.length}/{MAX_COLLECTION}
          </span>
        </div>
        {ids.length ? (
          <ol className="divide-y divide-rule-soft border border-rule-soft">
            {ids.map((articleId, index) => {
              const article = known[articleId];
              const title = article ? article.title || "Untitled" : "Unknown article";
              return (
                <li key={articleId} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="meta tabular w-5 shrink-0">{String(index + 1).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-[1.0625rem] leading-snug text-ink">{title}</p>
                    {article ? (
                      <p className={cx("meta mt-0.5 truncate", article.status !== "published" && "text-accent")}>
                        {articleMeta(article)}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move “${title}” up`}
                    >
                      <span aria-hidden>↑</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => move(index, 1)}
                      disabled={index === ids.length - 1}
                      aria-label={`Move “${title}” down`}
                    >
                      <span aria-hidden>↓</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => set({ articleIds: ids.filter((x) => x !== articleId) })}
                      aria-label={`Remove “${title}” from the collection`}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="border border-dashed border-rule-soft px-4 py-6 text-center text-sm text-muted">
            No articles yet. Add up to {MAX_COLLECTION} below, then arrange them in reading order.
          </p>
        )}
        {visible("articleIds") ? (
          <p className="text-[0.8125rem] text-danger" role="alert">
            {visible("articleIds")}
          </p>
        ) : null}
      </div>

      {full ? (
        <Notice>This collection is full ({MAX_COLLECTION} articles). Remove one to add another.</Notice>
      ) : (
        <ArticlePicker
          label="Add articles"
          actionLabel="Add"
          selectedIds={ids}
          onPick={(article) => {
            remember(article);
            if (!ids.includes(article.id) && ids.length < MAX_COLLECTION) set({ articleIds: [...ids, article.id] });
          }}
        />
      )}
    </div>
  );
}
