"use client";

import { useId, useMemo, useState, useTransition, type FormEvent } from "react";
import { ContentEditor } from "@/components/editor/ContentEditor";
import { useToast } from "@/components/admin/toast";
import { Field, Input, Textarea } from "@/components/admin/ui";
import { saveAboutSettingsAction } from "@/lib/admin/settings-actions";
import type { JSONContent } from "@/lib/content/types";
import type { MediaItem } from "@/lib/media/service";
import type { AboutSettings } from "@/lib/settings/schema";
import { aboutSchema } from "@/lib/settings/schema";
import { collectIssues } from "./issues";
import { MediaField } from "./media-field";
import { SaveBar } from "./save-bar";
import { useUnsavedChanges } from "./use-unsaved-changes";

type Values = { title: string; intro: string; portrait: MediaItem | null; content: JSONContent };

/** Edits the About page (`about` setting): title, standfirst, portrait and rich content. */
export function AboutForm({ initial, portrait }: { initial: AboutSettings; portrait: MediaItem | null }) {
  const toast = useToast();
  const uid = useId();
  const [baseline, setBaseline] = useState<Values>(() => ({
    title: initial.title,
    intro: initial.intro,
    portrait,
    content: initial.content,
  }));
  const [title, setTitle] = useState(initial.title);
  const [intro, setIntro] = useState(initial.intro);
  const [image, setImage] = useState<MediaItem | null>(portrait);
  const [content, setContent] = useState<JSONContent>(initial.content);
  // Bumped to remount the editor with the saved content when changes are discarded.
  const [editorKey, setEditorKey] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const baselineContent = useMemo(() => JSON.stringify(baseline.content), [baseline.content]);
  const contentChanged = useMemo(() => JSON.stringify(content) !== baselineContent, [content, baselineContent]);
  const dirty =
    title !== baseline.title ||
    intro !== baseline.intro ||
    (image?.id ?? null) !== (baseline.portrait?.id ?? null) ||
    contentChanged;
  useUnsavedChanges(dirty);

  const validation = aboutSchema.safeParse({ title, intro, content, portraitId: image?.id ?? null });
  const errors = collectIssues(validation.success ? null : validation.error);
  const shown = (key: string) => (submitted || key !== "title" ? (errors[key] ?? null) : null);

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.success) {
      toast.show("Check the highlighted fields.", "error");
      return;
    }
    const sent = { title, intro, portrait: image, content };
    startSaving(async () => {
      const res = await saveAboutSettingsAction({ title, intro, content, portraitId: image?.id ?? null });
      if (!res.ok) return toast.show(res.error, "error");
      // The editor keeps what was typed; the stored copy is the sanitised one.
      setTitle(res.data.title);
      setIntro(res.data.intro);
      setBaseline({ ...sent, title: res.data.title, intro: res.data.intro });
      setSubmitted(false);
      toast.show("About page saved", "success");
    });
  }

  function discard() {
    setTitle(baseline.title);
    setIntro(baseline.intro);
    setImage(baseline.portrait);
    setContent(baseline.content);
    setEditorKey((k) => k + 1);
    setSubmitted(false);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Field label="Page title" htmlFor={`${uid}-title`} aside={`${title.trim().length}/120`} error={shown("title")}>
            <Input
              id={`${uid}-title`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!shown("title") || undefined}
              className="font-serif text-lg"
            />
          </Field>
          <Field
            label="Introduction"
            htmlFor={`${uid}-intro`}
            aside={`${intro.trim().length}/600`}
            error={shown("intro")}
            hint="The standfirst: a sentence or two set large beneath the title."
          >
            <Textarea
              id={`${uid}-intro`}
              rows={3}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              aria-invalid={!!shown("intro") || undefined}
              className="font-serif text-base"
            />
          </Field>
        </div>
        <MediaField
          label="Portrait"
          value={image}
          onChange={setImage}
          aspectClass="aspect-[4/5]"
          emptyText="No portrait. The page works without one."
          hint="A photograph of you, or anything that stands in for one. Portrait orientation works best."
          warning={image && !image.alt ? "This image has no alt text. Add it in the media library." : null}
        />
      </div>

      <section aria-labelledby={`${uid}-content`} className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id={`${uid}-content`} className="label text-ink">
            Page content
          </h2>
          {contentChanged ? <span className="meta normal-case">Edited</span> : null}
        </div>
        <ContentEditor
          key={editorKey}
          initialContent={baseline.content}
          onChange={setContent}
          placeholder="Who you are, what this magazine is for, how you work…"
          className="min-h-[24rem]"
        />
        {errors.content ? (
          <p className="text-[0.8125rem] text-danger" role="alert">
            {errors.content}
          </p>
        ) : (
          <p className="text-[0.8125rem] text-muted">
            Uses the same blocks as articles. Content is cleaned to the allowed blocks when you save.
          </p>
        )}
      </section>

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save About page" />
    </form>
  );
}
