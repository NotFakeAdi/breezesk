"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useToast } from "@/components/admin/toast";
import { cx, Field, Input, Panel, Textarea } from "@/components/admin/ui";
import { saveGeneralSettingsAction } from "@/lib/admin/settings-actions";
import type { MediaItem } from "@/lib/media/service";
import { generalSchema, type GeneralSettings } from "@/lib/settings/schema";
import { collectIssues } from "./issues";
import { MediaField } from "./media-field";
import { SaveBar } from "./save-bar";
import { Switch } from "./switch";
import { useUnsavedChanges } from "./use-unsaved-changes";

type TextKey = Exclude<keyof GeneralSettings, "defaultOgImageId" | "announcement" | "search">;
type Announcement = GeneralSettings["announcement"];
type Search = GeneralSettings["search"];
type AnnouncementTextKey = "text" | "linkLabel" | "href";
type Values = Record<TextKey, string> & { ogImage: MediaItem | null; announcement: Announcement; search: Search };

const LIMITS: Record<TextKey, number> = {
  siteName: 60,
  tagline: 160,
  description: 300,
  authorName: 80,
  twitterHandle: 30,
  footerNote: 300,
  disclaimer: 600,
};

const ANNOUNCEMENT_LIMITS = { text: 140, linkLabel: 40 } as const;
const ANNOUNCEMENT_KEYS = ["enabled", "text", "linkLabel", "href"] as const;
const SEARCH_KEYS = ["indexable", "googleVerification", "bingVerification"] as const;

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
    announcement: {
      enabled: s.announcement.enabled,
      text: s.announcement.text,
      linkLabel: s.announcement.linkLabel,
      href: s.announcement.href,
    },
    search: {
      indexable: s.search.indexable,
      googleVerification: s.search.googleVerification,
      bingVerification: s.search.bingVerification,
    },
  };
}

function same(a: Values, b: Values) {
  return (
    (Object.keys(LIMITS) as TextKey[]).every((k) => a[k] === b[k]) &&
    (a.ogImage?.id ?? null) === (b.ogImage?.id ?? null) &&
    ANNOUNCEMENT_KEYS.every((k) => a.announcement[k] === b.announcement[k]) &&
    SEARCH_KEYS.every((k) => a.search[k] === b.search[k])
  );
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
    announcement: {
      enabled: values.announcement.enabled,
      text: values.announcement.text,
      linkLabel: values.announcement.linkLabel,
      href: values.announcement.href,
    },
    search: {
      indexable: values.search.indexable,
      googleVerification: values.search.googleVerification,
      bingVerification: values.search.bingVerification,
    },
  };
  const validation = generalSchema.safeParse(payload);
  const errors = collectIssues(validation.success ? null : validation.error);

  const set = (key: TextKey, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const setAnnouncement = (patch: Partial<Announcement>) =>
    setValues((v) => ({ ...v, announcement: { ...v.announcement, ...patch } }));
  const setSearch = (patch: Partial<Search>) => setValues((v) => ({ ...v, search: { ...v.search, ...patch } }));
  const searchError = (key: "googleVerification" | "bingVerification") =>
    values.search[key].trim() ? (errors[`search.${key}`] ?? null) : null;
  const count = (key: TextKey) => `${values[key].trim().length}/${LIMITS[key]}`;
  // "Required" only after a save attempt; length and format problems right away.
  const errorFor = (key: TextKey) => {
    const message = errors[key] ?? null;
    if (!message) return null;
    return submitted || values[key].trim().length > 0 ? message : null;
  };
  // Same rule for the nested announcement fields (issue keys are dot paths).
  const announcementError = (key: AnnouncementTextKey) => {
    const message = errors[`announcement.${key}`] ?? null;
    if (!message) return null;
    return submitted || values.announcement[key].trim().length > 0 ? message : null;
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

  const announcement = values.announcement;
  const announcementText = announcement.text.trim();
  const announcementLabel = announcement.linkLabel.trim();
  const announcementTextError = announcementError("text");
  const announcementLabelError = announcementError("linkLabel");
  const announcementHrefError = announcementError("href");

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-8">
          <Panel
            title="Announcement bar"
            description="A one-line notice above the header on every public page. Readers can dismiss it."
          >
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <Switch
                  id={`${uid}-announcement-enabled`}
                  checked={announcement.enabled}
                  onChange={(enabled) => setAnnouncement({ enabled })}
                  label="Show the announcement bar"
                />
                <label htmlFor={`${uid}-announcement-enabled`} className="cursor-pointer text-sm text-ink">
                  Show the announcement bar
                </label>
              </div>
              <Field
                label="Text"
                htmlFor={`${uid}-announcement-text`}
                aside={`${announcementText.length}/${ANNOUNCEMENT_LIMITS.text}`}
                error={announcementTextError}
                hint="One short line, e.g. “New essay: The four-year cycle, tested.”"
              >
                <Input
                  id={`${uid}-announcement-text`}
                  value={announcement.text}
                  onChange={(e) => setAnnouncement({ text: e.target.value })}
                  aria-invalid={!!announcementTextError || undefined}
                />
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Link text"
                  htmlFor={`${uid}-announcement-linkLabel`}
                  aside={`${announcementLabel.length}/${ANNOUNCEMENT_LIMITS.linkLabel}`}
                  error={announcementLabelError}
                  hint="Optional, e.g. “Read it”."
                >
                  <Input
                    id={`${uid}-announcement-linkLabel`}
                    value={announcement.linkLabel}
                    onChange={(e) => setAnnouncement({ linkLabel: e.target.value })}
                    aria-invalid={!!announcementLabelError || undefined}
                  />
                </Field>
                <Field
                  label="Link"
                  htmlFor={`${uid}-announcement-href`}
                  error={announcementHrefError}
                  hint="A site path like /articles/… or a full https:// address."
                >
                  <Input
                    id={`${uid}-announcement-href`}
                    value={announcement.href}
                    onChange={(e) => setAnnouncement({ href: e.target.value })}
                    aria-invalid={!!announcementHrefError || undefined}
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono text-[0.8125rem]"
                  />
                </Field>
              </div>
              {announcementText ? (
                <div className="space-y-1.5">
                  <div
                    className={cx(
                      "bg-ink px-4 py-2 text-center text-[0.8125rem] text-paper",
                      !announcement.enabled && "opacity-50",
                    )}
                  >
                    {announcementText}
                    {announcementLabel ? (
                      <>
                        {" "}
                        <span className="underline underline-offset-4">{announcementLabel} →</span>
                      </>
                    ) : null}
                  </div>
                  <p className="text-[0.8125rem] text-muted">
                    {announcement.enabled ? "Preview" : "Preview — switched off"}
                  </p>
                </div>
              ) : null}
            </div>
          </Panel>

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

          <Panel
            title="Search engines"
            description="Keep the site out of Google and Bing while you prepare, then open it on launch day."
          >
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <Switch
                  id={`${uid}-search-indexable`}
                  checked={values.search.indexable}
                  onChange={(indexable) => setSearch({ indexable })}
                  label="Let search engines index the site"
                />
                <div className="space-y-1">
                  <label htmlFor={`${uid}-search-indexable`} className="cursor-pointer text-sm text-ink">
                    Let search engines index the site
                  </label>
                  <p className="text-[0.8125rem] text-muted">
                    {values.search.indexable
                      ? "Open: pages can appear in search results, and the sitemap lists every published piece."
                      : "Hidden: every page asks search engines not to index it, and the sitemap is empty. Readers with the link can still visit."}
                  </p>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Google Search Console code"
                  htmlFor={`${uid}-search-google`}
                  error={searchError("googleVerification")}
                  hint="Search Console → Add property → URL prefix → HTML tag. Paste the code or the whole tag."
                >
                  <Input
                    id={`${uid}-search-google`}
                    value={values.search.googleVerification}
                    onChange={(e) => setSearch({ googleVerification: e.target.value })}
                    aria-invalid={!!searchError("googleVerification") || undefined}
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono text-[0.8125rem]"
                  />
                </Field>
                <Field
                  label="Bing Webmaster Tools code"
                  htmlFor={`${uid}-search-bing`}
                  error={searchError("bingVerification")}
                  hint="Bing Webmaster Tools → Add site → HTML meta tag. Bing also feeds ChatGPT and Copilot search."
                >
                  <Input
                    id={`${uid}-search-bing`}
                    value={values.search.bingVerification}
                    onChange={(e) => setSearch({ bingVerification: e.target.value })}
                    aria-invalid={!!searchError("bingVerification") || undefined}
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono text-[0.8125rem]"
                  />
                </Field>
              </div>
              <p className="text-[0.8125rem] text-muted">
                After verifying, submit <span className="font-mono text-ink-2">/sitemap.xml</span> in both consoles so new
                pieces are found quickly.
              </p>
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
                emptyText="No default image. Pages without an image of their own share the generated name card."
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
