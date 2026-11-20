"use client";

import type { Editor } from "@tiptap/core";
import { useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Button, Checkbox, cx, Dialog, Field, Input, Notice, Select, Spinner, Textarea } from "@/components/admin/ui";
import { analyse, arrange, cleanDoc, textToDoc, type LayoutPlan } from "@/lib/content/auto-layout";
import type { FigureAttrs, JSONContent } from "@/lib/content/types";
import type { MediaItem } from "@/lib/media/service";
import { uploadImage } from "@/lib/media/upload-client";
import { Icon } from "../icons";
import { figureFromMedia } from "../lib/media";
import { plainDoc, type Meta, type TaxonomyItem } from "./model";

/**
 * Auto layout: the author brings the words and the images in order; this lays
 * the piece out like the rest of the magazine. The text itself is never
 * changed — see lib/content/auto-layout.ts. Everything it adds (a standfirst
 * and a pull quote taken from the author's own sentences, captions and image
 * descriptions typed here) is shown first and can be edited or switched off.
 * No AI or outside service is involved. Applying is a single step that Undo
 * reverses.
 */

export type AutoLayoutResult = {
  doc: JSONContent;
  meta: Partial<Meta>;
  /** Media items the editor should know about (new uploads, a new cover). */
  media: MediaItem[];
  /** Library descriptions to fill in where they were empty (the cover's alt text lives on the media item). */
  mediaAlt: { id: string; alt: string }[];
};

type Upload = { id: string; name: string; progress: number; item: MediaItem | null; error: string | null };
type ImageRow = {
  key: string;
  /** Unique per row: the same image can be the current cover and also sit in the text, or appear twice. */
  rowId: string;
  /** Body images count from 1 in order, matching `[image 2]` in the text; the current cover has none. */
  number: number | null;
  /** A second copy of an image already listed: it can't be picked as the cover on its own. */
  repeat: boolean;
  attrs: FigureAttrs;
  isNew: boolean;
  isCurrentCover: boolean;
};

const KEEP = "__keep__";
const NONE = "__none__";

export function AutoLayoutDialog(props: {
  open: boolean;
  onClose: () => void;
  editor: Editor | null;
  meta: Meta;
  media: Record<string, MediaItem>;
  categories: TaxonomyItem[];
  onApply: (result: AutoLayoutResult) => void;
}) {
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title="Auto layout"
      description="Lays your piece out like the rest of the magazine. Your words stay exactly as you wrote them."
      size="lg"
    >
      {props.open && props.editor ? <AutoLayoutPanel {...props} editor={props.editor} /> : null}
    </Dialog>
  );
}

function snippet(text: string, words = 8) {
  const list = text.replace(/\s+/g, " ").trim().split(" ");
  return list.slice(0, words).join(" ") + (list.length > words ? "…" : "");
}

function AutoLayoutPanel({
  onClose,
  editor,
  meta,
  media,
  categories,
  onApply,
}: {
  onClose: () => void;
  editor: Editor;
  meta: Meta;
  media: Record<string, MediaItem>;
  categories: TaxonomyItem[];
  onApply: (result: AutoLayoutResult) => void;
}) {
  const id = useId();
  // The editor's document as it was when the dialog opened.
  const [editorDoc] = useState(() => plainDoc(editor.getJSON()));
  // Words, not just any content: a doc of only images is one to paste text into.
  const [editorHasText] = useState(() => analyse(cleanDoc(editorDoc)).blocks.length > 0);
  // Paste mode keeps the editor's images but not its embedded videos or charts.
  const [editorHasEmbeds] = useState(() => (editorDoc.content ?? []).some((n) => n.type === "embed" || n.type === "chart"));
  const [mode, setMode] = useState<"editor" | "paste">(editorHasText ? "editor" : "paste");
  const [pasteText, setPasteText] = useState("");
  const [uploads, setUploads] = useState<Upload[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLInputElement>(null);

  /* ----------------------------- source ------------------------------ */

  const newFigures = useMemo(
    () => uploads.filter((u) => u.item).map((u): JSONContent => ({ type: "figure", attrs: figureFromMedia(u.item!) })),
    [uploads],
  );
  const source = useMemo(() => {
    // Pasted text keeps any images already in the editor, after the text and before new uploads.
    const base =
      mode === "paste"
        ? [...(textToDoc(pasteText).content ?? []), ...(editorDoc.content ?? []).filter((n) => n.type === "figure" || n.type === "gallery")]
        : (editorDoc.content ?? []);
    return cleanDoc({ type: "doc", content: [...base, ...newFigures] });
  }, [mode, pasteText, editorDoc, newFigures]);
  const analysis = useMemo(() => analyse(source), [source]);

  const currentCover = meta.coverImageId ? media[meta.coverImageId] : undefined;
  const newKeys = useMemo(() => new Set(uploads.map((u) => u.item?.id).filter(Boolean) as string[]), [uploads]);
  const images: ImageRow[] = useMemo(() => {
    const seen = new Map<string, number>();
    const rows: ImageRow[] = analysis.images
      .filter((img) => !img.inGallery)
      .map((img, i) => {
        const copies = seen.get(img.key) ?? 0;
        seen.set(img.key, copies + 1);
        return { key: img.key, rowId: `${img.key}#${copies}`, number: i + 1, repeat: copies > 0, attrs: img.attrs, isNew: newKeys.has(img.key), isCurrentCover: false };
      });
    if (currentCover) {
      rows.unshift({ key: currentCover.id, rowId: `cover:${currentCover.id}`, number: null, repeat: false, attrs: figureFromMedia(currentCover), isNew: false, isCurrentCover: true });
    }
    return rows;
  }, [analysis, newKeys, currentCover]);
  const bodyImages = images.filter((r) => !r.isCurrentCover);
  const galleryImages = analysis.images.filter((img) => img.inGallery);
  const newRows = bodyImages.filter((r) => r.isNew);

  /* ----------------------------- choices ----------------------------- */

  const [coverChoice, setCoverChoice] = useState<string | null>(null);
  const defaultCover = meta.coverImageId ? KEEP : (bodyImages.find((r) => r.attrs.mediaId)?.key ?? NONE);
  const cover = coverChoice && (coverChoice === KEEP || coverChoice === NONE || bodyImages.some((r) => r.key === coverChoice)) ? coverChoice : defaultCover;

  const trailingRun = useMemo(() => {
    const content = source.content ?? [];
    let n = 0;
    for (let i = content.length - 1; i >= 0 && content[i].type === "figure"; i--) n++;
    return n > 0 && n < content.length;
  }, [source]);
  const canSpread = analysis.clustered || (trailingRun && (newFigures.length > 0 || mode === "paste"));
  const [spreadOff, setSpreadOff] = useState(false);
  const [galleries, setGalleries] = useState(true);
  const [alignImages, setAlignImages] = useState(true);

  const needsStandfirst = !meta.excerpt.trim();
  const [standfirst, setStandfirst] = useState<string | null>(null);
  const [pullChoice, setPullChoice] = useState<string | null>(null);
  // A pull quote sits between two paragraphs, so a one-paragraph piece is offered none.
  const canQuote = !analysis.hasPullQuote && analysis.paragraphs >= 2 && analysis.pullQuotes.length > 0;
  const pullDefault = canQuote && analysis.words >= 300 ? analysis.pullQuotes[0] : NONE;
  const pull = !canQuote ? NONE : pullChoice && (pullChoice === NONE || analysis.pullQuotes.includes(pullChoice)) ? pullChoice : pullDefault;
  const [categoryId, setCategoryId] = useState(meta.categoryId ?? "");

  const [imageText, setImageText] = useState<Record<string, { alt: string; caption: string }>>({});

  const standfirstOptions = analysis.standfirsts;
  const standfirstValue = standfirst ?? standfirstOptions[0] ?? "";

  /* ----------------------------- actions ----------------------------- */

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter((f) => /^image\/(jpeg|png|webp|avif|gif)$/.test(f.type));
    event.target.value = "";
    for (const file of files) {
      const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setUploads((list) => [...list, { id: uid, name: file.name, progress: 0, item: null, error: null }]);
      const patch = (p: Partial<Upload>) => setUploads((list) => list.map((u) => (u.id === uid ? { ...u, ...p } : u)));
      uploadImage(file, (progress) => patch({ progress }))
        .then((item) => patch({ item, progress: 1 }))
        .catch((err: unknown) => patch({ error: err instanceof Error ? err.message : "Upload failed." }));
    }
  }

  function moveUpload(uid: string, delta: -1 | 1) {
    setUploads((list) => {
      const i = list.findIndex((u) => u.id === uid);
      // Swap with the nearest finished upload: pending and failed ones aren't in the list of images.
      let j = i + delta;
      while (j >= 0 && j < list.length && !list[j].item) j += delta;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function readTextFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) setPasteText(await file.text());
  }

  const uploading = uploads.some((u) => !u.item && !u.error);
  const hasText = analysis.blocks.length > 0;

  function apply() {
    const coverKey = cover === KEEP || cover === NONE ? null : cover;
    const plan: LayoutPlan = {
      coverKey,
      spreadImages: canSpread && !spreadOff,
      galleries,
      alignImages,
      pullQuote: pull === NONE ? null : pull,
      headings: [],
      imageText,
    };
    const { doc, cover: coverAttrs } = arrange(source, plan);

    const patch: Partial<Meta> = {};
    if (needsStandfirst && standfirstValue.trim()) patch.excerpt = standfirstValue.trim().slice(0, 600);
    if (categoryId && categoryId !== meta.categoryId) patch.categoryId = categoryId;

    const extra: MediaItem[] = uploads.flatMap((u) => (u.item ? [u.item] : []));
    const mediaAlt: AutoLayoutResult["mediaAlt"] = [];
    if (coverAttrs?.mediaId) {
      patch.coverImageId = coverAttrs.mediaId;
      if (!extra.some((m) => m.id === coverAttrs.mediaId)) {
        extra.push({ id: coverAttrs.mediaId, url: coverAttrs.src, filename: "", mimeType: "", sizeBytes: 0, width: coverAttrs.width, height: coverAttrs.height, alt: coverAttrs.alt, caption: coverAttrs.caption, credit: coverAttrs.credit, blurDataUrl: null, createdAt: "" });
      }
      // Its library description is filled in only when it was written here (the image had none).
      // The figure in the text can lack one the library already has, so that is checked too.
      const written = imageText[coverAttrs.mediaId]?.alt?.trim();
      const original = images.find((r) => r.key === coverAttrs.mediaId)?.attrs.alt.trim();
      const library = (media[coverAttrs.mediaId] ?? uploads.find((u) => u.item?.id === coverAttrs.mediaId)?.item)?.alt.trim();
      if (written && !original && !library) mediaAlt.push({ id: coverAttrs.mediaId, alt: written });
    } else if (cover === KEEP && currentCover && !currentCover.alt.trim()) {
      const alt = imageText[currentCover.id]?.alt?.trim();
      if (alt) mediaAlt.push({ id: currentCover.id, alt });
    }
    onApply({ doc, meta: patch, media: extra, mediaAlt });
  }

  /* ---------------------------- checklist ---------------------------- */

  const coverKeyForCheck = cover === KEEP ? meta.coverImageId : cover === NONE ? null : cover;
  const coverRow = images.find((r) => r.key === coverKeyForCheck);
  const altFor = (key: string, own: string) => own.trim() || imageText[key]?.alt?.trim() || "";
  // Gallery images can't be described here, only in the editor, but they still count.
  const galleryUndescribed = galleryImages.some((img) => !altFor(img.key, img.attrs.alt));
  const checklist: { label: string; done: boolean; note?: string }[] = [
    { label: "Headline", done: !!meta.title.trim(), note: "Write it above the text." },
    { label: "Standfirst under the headline", done: !needsStandfirst || !!standfirstValue.trim() },
    { label: "Cover image", done: !!coverKeyForCheck, note: "Add an image and pick it as the cover." },
    { label: "Cover image described", done: !coverRow || !!altFor(coverRow.key, coverRow.attrs.alt), note: "Fill in its description below." },
    {
      label: "Every image described",
      done: bodyImages.filter((r) => r.key !== coverKeyForCheck).every((r) => !!altFor(r.key, r.attrs.alt)) && !galleryUndescribed,
      note: galleryUndescribed
        ? "Descriptions are read out to people using screen readers. Describe gallery images in the editor."
        : "Descriptions are read out to people using screen readers.",
    },
    { label: "Category", done: !!categoryId },
  ];

  /* ------------------------------ render ----------------------------- */

  return (
    <div className="space-y-8">
      {/* Text */}
      <section className="space-y-3" aria-labelledby={`${id}-text`}>
        <h3 id={`${id}-text`} className="label text-ink">
          1 · Your text
        </h3>
        <div
          className="grid gap-2 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Where the text comes from"
          onKeyDown={(e) => {
            // Arrow keys move between the two choices, as in any radio group.
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) || !editorHasText) return;
            e.preventDefault();
            const next = mode === "editor" ? "paste" : "editor";
            setMode(next);
            e.currentTarget.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus();
          }}
        >
          <Choice
            value="editor"
            checked={mode === "editor"}
            onSelect={() => setMode("editor")}
            disabled={!editorHasText}
            title="Use the text in the editor"
            text={editorHasText ? "Bold, italics and links you pasted stay as they are." : "The editor is empty."}
          />
          <Choice
            value="paste"
            checked={mode === "paste"}
            onSelect={() => setMode("paste")}
            title={editorHasText ? "Replace it with pasted text" : "Paste your text"}
            text="From Notes, Docs or anywhere. Leave a blank line between paragraphs."
          />
        </div>
        {mode === "paste" ? (
          <div className="space-y-2">
            <Textarea
              data-autofocus
              aria-label="Your text"
              rows={9}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"Paste your piece here.\n\nPut [image] on its own line where a picture should go, or leave it out and the images are spread through the text.\n\n## A line starting with ## becomes a subheading."}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-muted">
              <span>{analysis.words ? `${analysis.words} words · ${analysis.paragraphs} paragraphs` : "Nothing pasted yet."}</span>
              <span>
                <input ref={textInput} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void readTextFile(e)} />
                <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={() => textInput.current?.click()}>
                  Open a .txt or .md file
                </button>
              </span>
            </div>
            {editorHasText || editorHasEmbeds ? (
              <Notice tone="warning">
                {editorHasEmbeds
                  ? "Applying replaces the text, videos and charts in the editor (images there are kept). Undo (Ctrl+Z) brings them back."
                  : "Applying replaces the text in the editor (images there are kept). Undo (Ctrl+Z) brings it back."}
              </Notice>
            ) : null}
          </div>
        ) : (
          <p className="text-[0.8125rem] text-muted">
            {analysis.words} words in {analysis.paragraphs} paragraphs{analysis.headings ? `, ${analysis.headings} subheading${analysis.headings === 1 ? "" : "s"}` : ""}.
          </p>
        )}
      </section>

      {/* Images */}
      <section className="space-y-3" aria-labelledby={`${id}-images`}>
        <div className="flex items-baseline justify-between gap-4">
          <h3 id={`${id}-images`} className="label text-ink">
            2 · Images, in order
          </h3>
          <span>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={addFiles} />
            <Button size="sm" onClick={() => fileInput.current?.click()}>
              <Icon name="plus" size={14} /> Add images
            </Button>
          </span>
        </div>

        {images.length === 0 && uploads.length === 0 ? (
          <p className="border border-dashed border-rule-soft px-4 py-6 text-center text-sm text-muted">
            No images yet. Add them here in the order you want, or drop them into the editor where they belong.
          </p>
        ) : (
          <ol className="divide-y divide-rule-soft border-y border-rule-soft">
            {images.map((row) => (
              <ImageRowView
                key={row.rowId}
                row={row}
                radioName={`${id}-cover`}
                isCover={row.isCurrentCover ? cover === KEEP : cover === row.key && !row.repeat}
                canBeCover={!!row.attrs.mediaId && !row.repeat}
                onCover={() => setCoverChoice(row.isCurrentCover ? KEEP : row.key)}
                text={imageText[row.key] ?? { alt: "", caption: "" }}
                onText={(t) => setImageText((all) => ({ ...all, [row.key]: t }))}
                move={
                  row.isNew
                    ? (delta) => {
                        const u = uploads.find((x) => x.item?.id === row.key);
                        if (u) moveUpload(u.id, delta);
                      }
                    : undefined
                }
                canMove={{ earlier: newRows[0] !== row, later: newRows[newRows.length - 1] !== row }}
                remove={row.isNew ? () => setUploads((list) => list.filter((x) => x.item?.id !== row.key)) : undefined}
              />
            ))}
            {uploads
              .filter((u) => !u.item)
              .map((u) => (
                <li key={u.id} className="flex items-center gap-3 py-3 text-sm">
                  {u.error ? <span className="text-danger">{u.name}: {u.error}</span> : <><Spinner /> <span className="min-w-0 flex-1 truncate">{u.name}</span><span className="meta tabular">{Math.round(u.progress * 100)}%</span></>}
                  {u.error ? (
                    <button type="button" className="label ml-auto text-muted hover:text-ink" onClick={() => setUploads((l) => l.filter((x) => x.id !== u.id))}>
                      Dismiss
                    </button>
                  ) : null}
                </li>
              ))}
          </ol>
        )}
        {!meta.coverImageId && bodyImages.some((r) => r.attrs.mediaId) ? (
          // Without this the first image always left the text: there was no way to say "no cover".
          <label className="flex items-center gap-2 text-[0.8125rem]">
            <input type="radio" name={`${id}-cover`} className="size-4 accent-ink" checked={cover === NONE} onChange={() => setCoverChoice(NONE)} />
            No cover image: keep every image in the text
          </label>
        ) : null}
        {cover !== KEEP && cover !== NONE ? (
          <p className="text-[0.8125rem] text-muted">The cover image moves to the top of the page, so it isn&rsquo;t repeated in the text.</p>
        ) : null}
        {bodyImages.length || galleryImages.length ? (
          <div className="grid gap-3 pt-1">
            {canSpread ? (
              <Checkbox
                label="Spread the images through the text"
                description={analysis.markers ?"Images go where you put [image]; any others are spaced out evenly." : "They are placed between paragraphs, evenly, in the order above."}
                checked={!spreadOff}
                onChange={(e) => setSpreadOff(!e.target.checked)}
              />
            ) : null}
            <Checkbox label="Show images that sit together side by side" description="Two to three in a row, as a gallery." checked={galleries} onChange={(e) => setGalleries(e.target.checked)} />
            <Checkbox label="Size images to their shape" description="Large landscapes run wide; tall images sit beside the text." checked={alignImages} onChange={(e) => setAlignImages(e.target.checked)} />
          </div>
        ) : null}
      </section>

      {/* Extras */}
      <section className="space-y-5" aria-labelledby={`${id}-extras`}>
        <h3 id={`${id}-extras`} className="label text-ink">
          3 · Finishing touches
        </h3>

        {needsStandfirst ? (
          <Field label="Standfirst" htmlFor={`${id}-standfirst`} hint="The sentence or two under the headline. Also used when the piece is shared.">
            {/* The standfirst is stored up to 600 characters; a limit here beats cutting the author off silently. */}
            <Textarea id={`${id}-standfirst`} rows={2} maxLength={600} value={standfirstValue} onChange={(e) => setStandfirst(e.target.value)} placeholder="A sentence or two that sets up the piece" />
            {standfirstOptions.length > 1 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {standfirstOptions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStandfirst(s)}
                    aria-pressed={s === standfirstValue}
                    className={cx("max-w-full truncate border px-2 py-1 text-left text-[0.75rem]", s === standfirstValue ? "border-ink text-ink" : "border-rule-soft text-muted hover:text-ink")}
                    title={s}
                  >
                    {snippet(s, 9)}
                  </button>
                ))}
              </div>
            ) : null}
          </Field>
        ) : (
          <p className="text-[0.8125rem] text-muted">Your standfirst is kept as it is.</p>
        )}

        {canQuote ? (
          <fieldset className="space-y-2">
            <legend className="label mb-2 text-ink">Pull quote</legend>
            <p className="-mt-1 text-[0.8125rem] text-muted">A line from your piece, shown large between paragraphs. It is copied word for word.</p>
            {[...analysis.pullQuotes, NONE].map((q) => (
              <label key={q} className="flex cursor-pointer items-start gap-3 text-sm leading-snug">
                <input type="radio" name={`${id}-pull`} className="mt-0.5 size-4 accent-ink" checked={pull === q} onChange={() => setPullChoice(q)} />
                <span className={q === NONE ? "text-muted" : "text-ink"}>{q === NONE ? "No pull quote" : `“${q}”`}</span>
              </label>
            ))}
          </fieldset>
        ) : null}

        {analysis.words > 600 && analysis.headings === 0 ? (
          <p className="text-[0.8125rem] text-muted">
            Tip: longer pieces read better with a few subheadings. Start a line with ## in pasted text, or use the H button in the
            toolbar.
          </p>
        ) : null}

        {!meta.categoryId && categories.length ? (
          <Field label="Category" htmlFor={`${id}-category`}>
            <Select id={`${id}-category`} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Choose a category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </section>

      {/* Checklist */}
      <section className="space-y-2 border-t border-rule-soft pt-5" aria-labelledby={`${id}-check`}>
        <h3 id={`${id}-check`} className="label text-ink">
          Before you publish
        </h3>
        <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
          {checklist.map((c) => (
            <li key={c.label} className="flex items-start gap-2">
              <span aria-hidden className={cx("mt-[0.3rem] inline-block size-2.5 shrink-0 border", c.done ? "border-ink bg-ink" : "border-muted")} />
              <span className={c.done ? "text-ink" : "text-muted"}>
                {c.label}
                <span className="sr-only">{c.done ? " — done" : " — missing"}</span>
                {!c.done && c.note ? <span className="block text-[0.75rem]">{c.note}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="sticky -bottom-5 -mx-6 -mb-5 flex flex-wrap items-center justify-end gap-2 border-t border-rule-soft bg-paper px-6 py-4">
        <span className="mr-auto text-[0.8125rem] text-muted">You can undo it with Ctrl+Z.</span>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={apply} disabled={!hasText || uploading}>
          {uploading ? "Uploading…" : "Apply layout"}
        </Button>
      </div>
    </div>
  );
}

function Choice({
  value,
  checked,
  onSelect,
  title,
  text,
  disabled,
}: {
  value: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  text: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      data-mode={value}
      // One tab stop for the group, on the chosen option; the arrow keys move between them.
      tabIndex={checked ? 0 : -1}
      disabled={disabled}
      onClick={onSelect}
      className={cx(
        "border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "border-ink bg-paper-2" : "border-rule-soft hover:border-muted",
      )}
    >
      <span className="block text-sm font-medium text-ink">{title}</span>
      <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted">{text}</span>
    </button>
  );
}

function ImageRowView({
  row,
  radioName,
  isCover,
  canBeCover,
  onCover,
  text,
  onText,
  move,
  canMove,
  remove,
}: {
  row: ImageRow;
  radioName: string;
  isCover: boolean;
  canBeCover: boolean;
  onCover: () => void;
  text: { alt: string; caption: string };
  onText: (t: { alt: string; caption: string }) => void;
  move?: (delta: -1 | 1) => void;
  canMove: { earlier: boolean; later: boolean };
  remove?: () => void;
}) {
  const name = row.number === null ? "the current cover" : `image ${row.number}`;
  const ownAlt = row.attrs.alt.trim();
  const ownCaption = row.attrs.caption.trim();
  const small = row.attrs.width !== null && row.attrs.width < (isCover ? 1600 : 1000);
  return (
    <li className="flex gap-3 py-3">
      <div className="w-20 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail of an already-processed upload */}
        <img src={row.attrs.src} alt="" className="aspect-[4/3] w-full border border-rule-soft object-cover" />
        <p className="meta mt-1 tabular normal-case">
          {row.number ?? "Cover"}
          {row.isNew ? " · new" : ""}
        </p>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <label className={cx("flex items-center gap-2 text-[0.8125rem]", !canBeCover && "opacity-50")}>
            <input type="radio" name={radioName} className="size-4 accent-ink" checked={isCover} disabled={!canBeCover} onChange={onCover} />
            Cover
            <span className="sr-only"> — {name}</span>
          </label>
          {small ? (
            <span className="text-[0.75rem] text-accent">
              {row.attrs.width}px wide — {isCover ? "a cover looks sharper at 2000px or more" : "may look soft at full width"}
            </span>
          ) : null}
          {move || remove ? (
            <span className="ml-auto flex items-center gap-1">
              {move ? (
                <>
                  <button type="button" aria-label={`Move ${name} earlier`} className="p-1 text-muted hover:text-ink disabled:opacity-30" disabled={!canMove.earlier} onClick={() => move(-1)}>
                    <Icon name="arrowUp" size={14} />
                  </button>
                  <button type="button" aria-label={`Move ${name} later`} className="p-1 text-muted hover:text-ink disabled:opacity-30" disabled={!canMove.later} onClick={() => move(1)}>
                    <Icon name="arrowDown" size={14} />
                  </button>
                </>
              ) : null}
              {remove ? (
                <button type="button" aria-label={`Remove ${name}`} className="p-1 text-muted hover:text-danger" onClick={remove}>
                  <Icon name="close" size={14} />
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
        {ownAlt ? (
          <p className="text-[0.8125rem] text-ink-2">
            <span className="text-muted">Description: </span>
            {ownAlt}
          </p>
        ) : (
          <Input aria-label={`Description of ${name}`} placeholder="Describe the image (read out by screen readers)" value={text.alt} onChange={(e) => onText({ ...text, alt: e.target.value })} className="h-9" />
        )}
        {row.isCurrentCover || isCover ? null : ownCaption ? (
          <p className="text-[0.8125rem] text-ink-2">
            <span className="text-muted">Caption: </span>
            {ownCaption}
          </p>
        ) : (
          <Input aria-label={`Caption for ${name}`} placeholder="Caption (optional)" value={text.caption} onChange={(e) => onText({ ...text, caption: e.target.value })} className="h-9" />
        )}
      </div>
    </li>
  );
}
