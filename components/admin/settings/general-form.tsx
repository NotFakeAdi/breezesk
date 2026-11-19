"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useToast } from "@/components/admin/toast";
import { Field, Input, Panel, Textarea } from "@/components/admin/ui";
import { saveGeneralSettingsAction } from "@/lib/admin/settings-actions";
import type { MediaItem } from "@/lib/media/service";
import { generalSchema, type GeneralSettings } from "@/lib/settings/schema";
import { collectIssues } from "./issues";
import { MediaField } from "./media-field";
import { SaveBar } from "./save-bar";
import { useUnsavedChanges } from "./use-unsaved-changes";

type TextKey = Exclude<keyof GeneralSettings, "defaultOgImageId">;
type Values = Record<TextKey, string> & { ogImage: MediaItem | null };

const LIMITS: Record<TextKey, number> = {
  siteName: 60,
  tagline: 160,
  description: 300,
  authorName: 80,
  twitterHandle: 30,
  footerNote: 300,
  disclaimer: 600,
};

function toValues(s: GeneralSettings, ogImage: MediaItem | null): Values {
  return {
    siteName: s.siteName,
    tagline: s.tagline,
    description: s.description,
    authorName: s.authorName,
    twitterHandle: s.twitterHandle.replace(/^@/, ""),
    footerNote: s.footerNote,
    disclaimer: s.disclaimer,
    ogImage,
  };
}

function same(a: Values, b: Values) {
  return (Object.keys(LIMITS) as TextKey[]).every((k) => a[k] === b[k]) && (a.ogImage?.id ?? null) === (b.ogImage?.id ?? null);
}

/** Edits the `general` setting: identity, SEO defaults, footer and disclaimer. */
export function GeneralForm({ initial, ogImage }: { initial: GeneralSettings; ogImage: MediaItem | null }) {
  const toast = useToast();
  const uid = useId();
  const [baseline, setBaseline] = useState(() => toValues(initial, ogImage));
  const [values, setValues] = useState(baseline);
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const dirty = !same(values, baseline);
  useUnsavedChanges(dirty);

  const payload = {
    siteName: values.siteName,
    tagline: values.tagline,
    description: values.description,
    authorName: values.authorName,
    twitterHandle: values.twitterHandle,
    footerNote: values.footerNote,
    disclaimer: values.disclaimer,
    defaultOgImageId: values.ogImage?.id ?? null,
  };
  const validation = generalSchema.safeParse(payload);
  const errors = collectIssues(validation.success ? null : validation.error);

  const set = (key: TextKey, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const count = (key: TextKey) => `${values[key].trim().length}/${LIMITS[key]}`;
  // "Required" only after a save attempt; length and format problems right away.
  const errorFor = (key: TextKey) => {
    const message = errors[key] ?? null;
    if (!message) return null;
    return submitted || values[key].trim().length > 0 ? message : null;
  };

  function text(key: TextKey, label: string, opts: { hint?: ReactNode; rows?: number; serif?: boolean } = {}) {
    const id = `${uid}-${key}`;
    const error = errorFor(key);
    return (
      <Field label={label} htmlFor={id} aside={count(key)} error={error} hint={opts.hint}>
        {opts.rows ? (
          <Textarea
            id={id}
            rows={opts.rows}
            value={values[key]}
            onChange={(e) => set(key, e.target.value)}
            aria-invalid={!!error || undefined}
          />
        ) : (
          <Input
            id={id}
            value={values[key]}
            onChange={(e) => set(key, e.target.value)}
            aria-invalid={!!error || undefined}
            className={opts.serif ? "font-serif text-base" : undefined}
          />
        )}
      </Field>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.success) {
      toast.show("Check the highlighted fields.", "error");
      return;
    }
    startSaving(async () => {
      const res = await saveGeneralSettingsAction(payload);
      if (!res.ok) return toast.show(res.error, "error");
      const next = toValues(res.data, values.ogImage);
      setBaseline(next);
      setValues(next);
      setSubmitted(false);
      toast.show("General settings saved", "success");
    });
  }

  function discard() {
    setValues(baseline);
    setSubmitted(false);
  }

  const descriptionLength = values.description.trim().length;
  const handleError = errorFor("twitterHandle");
  const ogWarning =
    values.ogImage && values.ogImage.width && values.ogImage.width < 1200
      ? `This image is ${values.ogImage.width}px wide. 1200×630 or larger looks best when shared.`
      : null;

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-8">
          <Panel title="Identity">
            <div className="space-y-5">
              {text("siteName", "Site name", { hint: "The wordmark and the suffix of every page title." })}
              {text("tagline", "Tagline", { hint: "A one-line description, used in the homepage title.", serif: true })}
              {text("authorName", "Author name", { hint: "Credited as the author in page metadata." })}
              <Field
                label="X / Twitter handle"
                htmlFor={`${uid}-twitterHandle`}
                aside={count("twitterHandle")}
                error={handleError}
                hint="Credited on link previews shared on X. Leave empty if you have none."
              >
                <div className="flex">
                  <span
                    aria-hidden
                    className="grid h-10 shrink-0 place-items-center border border-r-0 border-rule-soft bg-paper-2 px-3 font-mono text-sm text-muted"
                  >
                    @
                  </span>
                  <Input
                    id={`${uid}-twitterHandle`}
                    value={values.twitterHandle}
                    onChange={(e) => set("twitterHandle", e.target.value.replace(/^@+/, ""))}
                    aria-invalid={!!handleError || undefined}
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono"
                  />
                </div>
              </Field>
            </div>
          </Panel>

          <Panel title="Search & sharing" description="Defaults for pages that do not set their own.">
            <div className="space-y-5">
              {text("description", "Description", {
                rows: 3,
                hint:
                  descriptionLength > 160
                    ? "Search engines usually show about 155–160 characters; the rest may be cut off."
                    : "Used by search engines and link previews. Aim for 120–160 characters.",
              })}
              <MediaField
                label="Default social sharing image"
                value={values.ogImage}
                onChange={(ogImage) => setValues((v) => ({ ...v, ogImage }))}
                aspectClass="aspect-[1200/630]"
                emptyText="No default image. Link previews without an article image will be text-only."
                hint="Used when a shared page has no image of its own. 1200×630 works best."
                warning={ogWarning}
              />
            </div>
          </Panel>

          <Panel title="Footer & disclaimer">
            <div className="space-y-5">
              {text("footerNote", "Footer note", { rows: 2, hint: "A short line for the bottom of every page." })}
              {text("disclaimer", "Disclaimer", {
                rows: 4,
                hint: "Your standing risk disclaimer for market and trading writing. Keep it plain and unambiguous.",
              })}
            </div>
          </Panel>
        </div>

        <section aria-labelledby={`${uid}-preview`} className="space-y-2 xl:sticky xl:top-6 xl:self-start">
          <h2 id={`${uid}-preview`} className="label text-ink">
            Search result preview
          </h2>
          <div className="border border-rule-soft bg-paper p-4">
            <p className="meta normal-case">{values.siteName.trim() || "Site name"}</p>
            <p className="mt-1 font-sans text-[1.0625rem] leading-snug text-ink underline decoration-rule-soft underline-offset-4">
              {values.siteName.trim() || "Site name"}
              {values.tagline.trim() ? ` — ${values.tagline.trim()}` : ""}
            </p>
            <p className="mt-1.5 text-[0.8125rem] leading-snug text-ink-2">
              {descriptionLength
                ? descriptionLength > 160
                  ? `${values.description.trim().slice(0, 157)}…`
                  : values.description.trim()
                : "No description."}
            </p>
          </div>
          <p className="text-[0.8125rem] text-muted">An approximation of how the homepage may appear in search results.</p>
        </section>
      </div>

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save settings" />
    </form>
  );
}
