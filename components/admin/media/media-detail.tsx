"use client";

/* eslint-disable @next/next/no-img-element -- admin previews are plain <img> for instant display of any stored size */
import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import { deleteMediaAction, mediaUsageAction, updateMediaAction } from "@/lib/media/actions";
import type { MediaItem } from "@/lib/media/service";
import { formatBytes, plural } from "../format";
import { LocalTime } from "../time";
import { useToast } from "../toast";
import { Button, ConfirmDialog, Dialog, Field, Input, Notice, Spinner, Textarea } from "../ui";

type Usage = { id: string; title: string; href: string }[];

/**
 * Detail panel for one image: large preview, file facts, editable alt /
 * caption / credit, where it is used, copy URL and delete.
 */
export function MediaDetailDialog({
  item,
  onClose,
  onUpdated,
  onDeleted,
}: {
  item: MediaItem;
  onClose: () => void;
  onUpdated: (item: MediaItem) => void;
  onDeleted: (item: MediaItem) => void;
}) {
  const toast = useToast();
  const formId = useId();
  const [alt, setAlt] = useState(item.alt);
  const [caption, setCaption] = useState(item.caption);
  const [credit, setCredit] = useState(item.credit);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, startSave] = useTransition();
  const [deleting, startDelete] = useTransition();

  const dirty = alt !== item.alt || caption !== item.caption || credit !== item.credit;
  const busy = saving || deleting;

  useEffect(() => {
    let cancelled = false;
    mediaUsageAction(item.id).then((res) => {
      if (cancelled) return;
      if (res.ok) setUsage(res.data);
      else setUsageError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [item.id]);

  function save() {
    startSave(async () => {
      const res = await updateMediaAction(item.id, { alt: alt.trim(), caption: caption.trim(), credit: credit.trim() });
      if (!res.ok) {
        toast.show(res.error, "error");
        return;
      }
      toast.show("Image details saved", "success");
      onUpdated(res.data);
    });
  }

  function remove() {
    startDelete(async () => {
      const res = await deleteMediaAction(item.id);
      if (!res.ok) {
        toast.show(res.error, "error");
        return;
      }
      toast.show(`Deleted ${item.filename}`, "success");
      setConfirmDelete(false);
      onDeleted(item);
    });
  }

  async function copyUrl() {
    const absolute = new URL(item.url, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(absolute);
      toast.show("Image URL copied", "success");
    } catch {
      toast.show(`Copy failed. The URL is ${absolute}`, "error");
    }
  }

  const used = usage?.length ?? 0;

  return (
    <>
      <Dialog
        open
        size="xl"
        onClose={() => !busy && onClose()}
        title="Image details"
        description={item.filename}
        footer={
          <>
            <Button variant="ghost" className="mr-auto text-danger hover:bg-danger/5" onClick={() => setConfirmDelete(true)} disabled={busy}>
              Delete…
            </Button>
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              {dirty ? "Discard" : "Close"}
            </Button>
            <Button variant="primary" type="submit" form={formId} disabled={!dirty} loading={saving}>
              Save details
            </Button>
          </>
        }
      >
        <div className="grid gap-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            <div className="flex items-center justify-center bg-paper-2" style={{ aspectRatio: item.width && item.height ? `${item.width} / ${item.height}` : "4 / 3", maxHeight: "60dvh" }}>
              <img src={item.url} alt={item.alt} className="max-h-[60dvh] w-full object-contain" />
            </div>
            <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-[0.8125rem]">
              <dt className="meta pt-px">Filename</dt>
              <dd className="break-all text-ink">{item.filename}</dd>
              <dt className="meta pt-px">Dimensions</dt>
              <dd className="font-mono tabular text-ink">{item.width && item.height ? `${item.width} × ${item.height} px` : "Unknown"}</dd>
              <dt className="meta pt-px">File size</dt>
              <dd className="font-mono tabular text-ink">{formatBytes(item.sizeBytes)}</dd>
              <dt className="meta pt-px">Type</dt>
              <dd className="font-mono text-ink">{item.mimeType.replace("image/", "").toUpperCase()}</dd>
              <dt className="meta pt-px">Uploaded</dt>
              <dd className="text-ink">
                <LocalTime iso={item.createdAt} style="datetime" />
              </dd>
              <dt className="meta pt-px">URL</dt>
              <dd className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate font-mono text-xs text-ink-2">{item.url}</span>
                <Button variant="secondary" size="sm" onClick={copyUrl} className="shrink-0">
                  Copy
                </Button>
              </dd>
            </dl>
          </div>

          <div className="min-w-0 space-y-6">
            <form
              id={formId}
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (dirty) save();
              }}
            >
              {!item.alt.trim() ? (
                <Notice tone="warning">This image has no alt text yet. Without it, readers using a screen reader miss the picture.</Notice>
              ) : null}
              <Field
                label="Alt text"
                htmlFor={`${formId}-alt`}
                hint="Describe what the image shows, as you would to someone who cannot see it. Leave empty only for purely decorative images."
                aside={`${alt.length}/500`}
              >
                <Textarea id={`${formId}-alt`} value={alt} maxLength={500} rows={3} onChange={(e) => setAlt(e.target.value)} />
              </Field>
              <Field label="Caption" htmlFor={`${formId}-caption`} hint="Default caption when the image is placed in an article." aside={`${caption.length}/1000`}>
                <Textarea id={`${formId}-caption`} value={caption} maxLength={1000} rows={2} onChange={(e) => setCaption(e.target.value)} />
              </Field>
              <Field label="Credit" htmlFor={`${formId}-credit`} hint="Photographer, agency or source.">
                <Input id={`${formId}-credit`} value={credit} maxLength={300} onChange={(e) => setCredit(e.target.value)} />
              </Field>
            </form>

            <section aria-labelledby={`${formId}-usage`} className="border-t border-rule-soft pt-4">
              <h3 id={`${formId}-usage`} className="label text-ink">
                Used in
              </h3>
              <div className="mt-2" aria-live="polite">
                {usageError ? (
                  <p className="text-[0.8125rem] text-danger">{usageError}</p>
                ) : usage === null ? (
                  <p className="flex items-center gap-2 text-[0.8125rem] text-muted">
                    <Spinner /> Checking where it is used…
                  </p>
                ) : usage.length === 0 ? (
                  <p className="text-[0.8125rem] text-muted">Not used anywhere.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {usage.map((a) => (
                      <li key={a.id}>
                        <Link href={a.href} className="text-[0.875rem] text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
                          {a.title.trim() || "Untitled"}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="mt-2 text-[0.75rem] leading-snug text-muted">
                Article covers, social images and images in the text (including unpublished edits), plus site settings.
              </p>
            </section>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => !deleting && setConfirmDelete(false)}
        onConfirm={remove}
        loading={deleting || (usage === null && !usageError)}
        title={used ? "This image is in use" : "Delete this image?"}
        confirmLabel={used ? "Delete anyway" : "Delete image"}
        description={item.filename}
      >
        {used ? (
          <div className="space-y-3">
            <Notice tone="error">
              It appears in {plural(used, "article")}. Deleting it removes it from storage: covers and social images using it are cleared,
              and the copies in article text will show as broken until replaced.
            </Notice>
            <ul className="list-inside list-disc text-[0.8125rem] text-ink-2">
              {usage!.slice(0, 6).map((a) => (
                <li key={a.id}>{a.title.trim() || "Untitled"}</li>
              ))}
              {used > 6 ? <li>and {used - 6} more</li> : null}
            </ul>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-ink-2">
            {usageError
              ? "Could not check where this image is used. If an article uses it, it will show as broken. The file is removed from storage permanently; this cannot be undone."
              : usage === null
                ? "Checking where it is used…"
                : "It is not used in any article. The file is removed from storage permanently; this cannot be undone."}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
