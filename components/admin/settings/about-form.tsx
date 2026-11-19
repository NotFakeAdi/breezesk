"use client";

import { useId, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { ContentEditor } from "@/components/editor/ContentEditor";
import { useToast } from "@/components/admin/toast";
import { Button, Field, Input, Textarea } from "@/components/admin/ui";
import { saveAboutSettingsAction } from "@/lib/admin/settings-actions";
import type { JSONContent } from "@/lib/content/types";
import type { MediaItem } from "@/lib/media/service";
import type { AboutSettings, FaqItem } from "@/lib/settings/schema";
import { aboutSchema } from "@/lib/settings/schema";
import { collectIssues } from "./issues";
import { MediaField } from "./media-field";
import { SaveBar } from "./save-bar";
import { useUnsavedChanges } from "./use-unsaved-changes";

type Values = {
  title: string;
  intro: string;
  portrait: MediaItem | null;
  content: JSONContent;
  faqTitle: string;
  faq: FaqItem[];
};

/** A FAQ item plus a stable React key; the key is stripped before validating and saving. */
type FaqRow = FaqItem & { key: string };

const MAX_FAQ = 20;

const toPlain = (rows: FaqRow[]): FaqItem[] => rows.map(({ question, answer }) => ({ question, answer }));

/** Edits the About page (`about` setting): title, standfirst, portrait, rich content and FAQ. */
export function AboutForm({ initial, portrait }: { initial: AboutSettings; portrait: MediaItem | null }) {
  const toast = useToast();
  const uid = useId();
  const nextKey = useRef(0);
  const [baseline, setBaseline] = useState<Values>(() => ({
    title: initial.title,
    intro: initial.intro,
    portrait,
    content: initial.content,
    faqTitle: initial.faqTitle,
    faq: initial.faq,
  }));
  const [title, setTitle] = useState(initial.title);
  const [intro, setIntro] = useState(initial.intro);
  const [image, setImage] = useState<MediaItem | null>(portrait);
  const [content, setContent] = useState<JSONContent>(initial.content);
  const [faqTitle, setFaqTitle] = useState(initial.faqTitle);
  const [faqRows, setFaqRows] = useState<FaqRow[]>(() => initial.faq.map((item, i) => ({ key: `i${i}`, ...item })));
  // Bumped to remount the editor with the saved content when changes are discarded.
  const [editorKey, setEditorKey] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const faq = toPlain(faqRows);
  const baselineContent = useMemo(() => JSON.stringify(baseline.content), [baseline.content]);
  const contentChanged = useMemo(() => JSON.stringify(content) !== baselineContent, [content, baselineContent]);
  const baselineFaq = useMemo(() => JSON.stringify(baseline.faq), [baseline.faq]);
  const dirty =
    title !== baseline.title ||
    intro !== baseline.intro ||
    (image?.id ?? null) !== (baseline.portrait?.id ?? null) ||
    contentChanged ||
    faqTitle !== baseline.faqTitle ||
    JSON.stringify(faq) !== baselineFaq;
  useUnsavedChanges(dirty);

  const validation = aboutSchema.safeParse({ title, intro, content, portraitId: image?.id ?? null, faqTitle, faq });
  const errors = collectIssues(validation.success ? null : validation.error);
  const shown = (key: string) => (submitted || key !== "title" ? (errors[key] ?? null) : null);
  // "Required" only after a save attempt; length problems right away.
  const faqError = (index: number, field: keyof FaqItem) => {
    const message = errors[`faq.${index}.${field}`] ?? null;
    if (!message) return null;
    return submitted || faqRows[index][field].trim().length > 0 ? message : null;
  };
  const faqFull = faqRows.length >= MAX_FAQ;

  function newKey() {
    nextKey.current += 1;
    return `n${nextKey.current}`;
  }

  function addQuestion() {
    if (faqFull) return;
    const key = newKey();
    setFaqRows((r) => [...r, { key, question: "", answer: "" }]);
    requestAnimationFrame(() => document.getElementById(`${uid}-faq-${key}-question`)?.focus());
  }

  function updateQuestion(key: string, patch: Partial<FaqItem>) {
    setFaqRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function moveQuestion(index: number, delta: -1 | 1) {
    setFaqRows((r) => {
      const next = [...r];
      const [row] = next.splice(index, 1);
      next.splice(index + delta, 0, row);
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.success) {
      toast.show("Check the highlighted fields.", "error");
      return;
    }
    const sent = { title, intro, portrait: image, content };
    const sentKeys = faqRows.map((row) => row.key);
    startSaving(async () => {
      const res = await saveAboutSettingsAction({
        title,
        intro,
        content,
        portraitId: image?.id ?? null,
        faqTitle,
        faq,
      });
      if (!res.ok) return toast.show(res.error, "error");
      // The editor keeps what was typed; the stored copy is the sanitised one.
      setTitle(res.data.title);
      setIntro(res.data.intro);
      setFaqTitle(res.data.faqTitle);
      // Same order and length as sent, so the rows keep their keys (no remount).
      setFaqRows(res.data.faq.map((item, i) => ({ key: sentKeys[i] ?? newKey(), ...item })));
      setBaseline({
        ...sent,
        title: res.data.title,
        intro: res.data.intro,
        faqTitle: res.data.faqTitle,
        faq: res.data.faq,
      });
      setSubmitted(false);
      toast.show("About page saved", "success");
    });
  }

  function discard() {
    setTitle(baseline.title);
    setIntro(baseline.intro);
    setImage(baseline.portrait);
    setContent(baseline.content);
    setFaqTitle(baseline.faqTitle);
    setFaqRows(baseline.faq.map((item) => ({ key: newKey(), ...item })));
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

      <section aria-labelledby={`${uid}-faq`} className="space-y-5">
        <div className="space-y-1">
          <h2 id={`${uid}-faq`} className="label text-ink">
            Questions &amp; answers
          </h2>
          <p className="text-[0.8125rem] text-muted">
            Shown as an accordion at the end of the About page, and in the homepage “Questions” section if you add one.
            Up to {MAX_FAQ}.
          </p>
        </div>

        <Field
          label="Heading"
          htmlFor={`${uid}-faqTitle`}
          aside={`${faqTitle.trim().length}/120`}
          error={shown("faqTitle")}
          hint="A second sentence is set in grey, e.g. “Questions, answered. Before you ask.”"
        >
          <Input
            id={`${uid}-faqTitle`}
            value={faqTitle}
            onChange={(e) => setFaqTitle(e.target.value)}
            aria-invalid={!!shown("faqTitle") || undefined}
            className="font-serif text-base"
          />
        </Field>

        {faqRows.length ? (
          <ol className="space-y-3">
            {faqRows.map((row, index) => {
              const questionError = faqError(index, "question");
              const answerError = faqError(index, "answer");
              const name = row.question.trim() || `question ${index + 1}`;
              return (
                <li key={row.key} className="border border-rule-soft p-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="meta tabular">{String(index + 1).padStart(2, "0")}</span>
                    <div className="-my-1 flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveQuestion(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move “${name}” up`}
                      >
                        <span aria-hidden>↑</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveQuestion(index, 1)}
                        disabled={index === faqRows.length - 1}
                        aria-label={`Move “${name}” down`}
                      >
                        <span aria-hidden>↓</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-danger"
                        onClick={() => setFaqRows((r) => r.filter((x) => x.key !== row.key))}
                        aria-label={`Remove “${name}”`}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-4">
                    <Field
                      label="Question"
                      htmlFor={`${uid}-faq-${row.key}-question`}
                      aside={`${row.question.trim().length}/200`}
                      error={questionError}
                    >
                      <Input
                        id={`${uid}-faq-${row.key}-question`}
                        value={row.question}
                        onChange={(e) => updateQuestion(row.key, { question: e.target.value })}
                        aria-invalid={!!questionError || undefined}
                      />
                    </Field>
                    <Field
                      label="Answer"
                      htmlFor={`${uid}-faq-${row.key}-answer`}
                      aside={`${row.answer.trim().length}/1200`}
                      error={answerError}
                      hint={index === 0 ? "Plain text. Leave a blank line between paragraphs." : undefined}
                    >
                      <Textarea
                        id={`${uid}-faq-${row.key}-answer`}
                        rows={3}
                        value={row.answer}
                        onChange={(e) => updateQuestion(row.key, { answer: e.target.value })}
                        aria-invalid={!!answerError || undefined}
                      />
                    </Field>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="border border-dashed border-rule-soft px-4 py-6 text-center text-sm text-muted">
            No questions yet. The FAQ is hidden until you add one.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={addQuestion} disabled={faqFull}>
            Add a question
          </Button>
          <span className="meta tabular">
            {faqRows.length}/{MAX_FAQ}
          </span>
        </div>
      </section>

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save About page" />
    </form>
  );
}
