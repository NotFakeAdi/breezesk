"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ConfirmDialog } from "@/components/admin/ui";

/**
 * Sticky footer for settings forms: shows whether there are unsaved changes,
 * offers Discard (confirmed) and Save. Must be rendered inside the <form>;
 * Save submits it, and Ctrl/⌘+S saves too.
 */
export function SaveBar({
  dirty,
  saving,
  onDiscard,
  saveLabel = "Save changes",
  disabled,
}: {
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
  saveLabel?: string;
  /** Extra condition that blocks saving (e.g. a field is invalid). */
  disabled?: boolean;
}) {
  const saveRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (dirty && !saving) saveRef.current?.form?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, saving]);

  return (
    <div className="sticky bottom-0 z-10 mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-ink bg-paper py-3">
      <p aria-live="polite" className="flex items-center gap-2 text-sm">
        {saving ? (
          <span className="text-muted">Saving…</span>
        ) : dirty ? (
          <>
            <span aria-hidden className="inline-block size-2 bg-accent" />
            <span className="font-medium text-ink">Unsaved changes</span>
          </>
        ) : (
          <span className="text-muted">All changes saved</span>
        )}
      </p>
      <div className="flex items-center gap-2">
        <span className="meta mr-2 hidden normal-case md:inline">Ctrl/⌘ S to save</span>
        <Button variant="ghost" onClick={() => setConfirming(true)} disabled={!dirty || saving}>
          Discard
        </Button>
        <Button ref={saveRef} type="submit" variant="primary" loading={saving} disabled={!dirty || disabled}>
          {saveLabel}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDiscard();
        }}
        title="Discard your changes?"
        description="Everything you changed since the last save will be reset. This cannot be undone."
        confirmLabel="Discard changes"
      />
    </div>
  );
}
