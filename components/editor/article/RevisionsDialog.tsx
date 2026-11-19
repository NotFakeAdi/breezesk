"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useState } from "react";
import { Button, cx, Dialog, Notice, Spinner } from "@/components/admin/ui";
import { getRevisionAction, listRevisionsAction } from "@/lib/articles/actions";
import type { EditorState, RevisionSummary } from "@/lib/articles/schema";
import { createExtensions } from "../extensions";
import { formatDateTime, numberFormat } from "../lib/format";
import { SURFACE_CLASS } from "../surface";

const REASON_LABEL: Record<RevisionSummary["reason"], string> = {
  autosave: "Autosave",
  manual: "Saved",
  publish: "Published",
  update: "Update",
  restore: "Restored",
};

type Loaded = { id: string; reason: RevisionSummary["reason"]; createdAt: string; state: EditorState };

export function RevisionsDialog({
  open,
  onClose,
  articleId,
  onRestore,
}: {
  open: boolean;
  onClose: () => void;
  articleId: string;
  onRestore: (revisionId: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="History"
      description="Snapshots are kept on manual save, publish, restore and every ten minutes while you write."
      size="xl"
    >
      {open ? <RevisionsPanel articleId={articleId} onRestore={onRestore} onClose={onClose} /> : null}
    </Dialog>
  );
}

function RevisionsPanel({
  articleId,
  onRestore,
  onClose,
}: {
  articleId: string;
  onRestore: (revisionId: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}) {
  const [list, setList] = useState<RevisionSummary[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Loaded | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listRevisionsAction(articleId)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setList(res.data);
        else setListError(res.error);
      })
      .catch(() => {
        if (!cancelled) setListError("Could not load the history. Check your connection.");
      });
    return () => {
      cancelled = true;
    };
  }, [articleId]);

  async function select(rev: RevisionSummary) {
    setLoadingId(rev.id);
    setError(null);
    try {
      const res = await getRevisionAction(articleId, rev.id);
      if (res.ok) setSelected(res.data);
      else setError(res.error);
    } catch {
      setError("Could not load that version.");
    } finally {
      setLoadingId(null);
    }
  }

  async function restore() {
    if (!selected) return;
    setRestoring(true);
    setError(null);
    const res = await onRestore(selected.id);
    setRestoring(false);
    if (res.ok) onClose();
    else setError(res.error ?? "Could not restore this version.");
  }

  if (listError) return <Notice tone="error">{listError}</Notice>;
  if (!list)
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
        <Spinner /> Loading history…
      </div>
    );
  if (!list.length)
    return (
      <div className="border border-dashed border-rule-soft px-6 py-14 text-center">
        <p className="headline text-xl">No history yet</p>
        <p className="mt-2 text-sm text-muted">Versions appear here after you save with ⌘/Ctrl+S, publish, or keep writing for a while.</p>
      </div>
    );

  return (
    <div className="grid gap-5 md:grid-cols-[16rem_minmax(0,1fr)]">
      <ul className="max-h-[22vh] overflow-y-auto border border-rule-soft md:max-h-[62vh]" aria-label="Versions">
        {list.map((rev) => (
          <li key={rev.id} className="border-b border-rule-soft last:border-b-0">
            <button
              type="button"
              aria-current={selected?.id === rev.id || undefined}
              onClick={() => select(rev)}
              className={cx(
                "block w-full px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                selected?.id === rev.id ? "bg-ink text-paper" : "hover:bg-paper-2",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-sans text-sm">{formatDateTime(rev.createdAt)}</span>
                {loadingId === rev.id ? <Spinner /> : null}
              </span>
              <span className={cx("mt-0.5 block font-mono text-[0.6875rem] uppercase tracking-wide", selected?.id === rev.id ? "text-paper/70" : "text-muted")}>
                {REASON_LABEL[rev.reason]} · {numberFormat.format(rev.wordCount)} words{rev.createdBy ? ` · ${rev.createdBy}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="min-w-0">
        {error ? (
          <div className="mb-4">
            <Notice tone="error">{error}</Notice>
          </div>
        ) : null}
        {selected ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-soft pb-3">
              <p className="meta normal-case">
                {REASON_LABEL[selected.reason]} · {formatDateTime(selected.createdAt)}
              </p>
              <Button variant="primary" size="sm" onClick={restore} loading={restoring}>
                Restore this version
              </Button>
            </div>
            <p className="text-xs text-muted">Restoring keeps a copy of your current version in this history, so it can be undone.</p>
            <div className="max-h-[52vh] overflow-y-auto border border-rule-soft px-4 py-8">
              <h3 className="headline mx-auto max-w-[var(--measure)] text-3xl text-ink">{selected.state.title || "Untitled"}</h3>
              {selected.state.excerpt ? (
                <p className="mx-auto mt-3 max-w-[var(--measure)] font-serif text-lg text-ink-2">{selected.state.excerpt}</p>
              ) : null}
              <div className="mt-8">
                <RevisionPreview key={selected.id} state={selected.state} />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-48 items-center justify-center border border-dashed border-rule-soft p-6 text-center text-sm text-muted">
            Select a version to preview it.
          </div>
        )}
      </div>
    </div>
  );
}

/** Read-only Tiptap instance with the same extensions, so the preview matches the editor exactly. */
function RevisionPreview({ state }: { state: EditorState }) {
  const [extensions] = useState(() => createExtensions({ editable: false }));
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions,
    content: state.content,
    editorProps: { attributes: { class: `${SURFACE_CLASS} min-h-0! pb-0!`, "aria-label": "Version preview" } },
  });
  return editor ? <EditorContent editor={editor} /> : <Spinner />;
}
