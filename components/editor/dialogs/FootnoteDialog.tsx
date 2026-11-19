"use client";

import { useId, useState } from "react";
import { Button, Dialog, Field, Textarea } from "@/components/admin/ui";
import { useInitialFocus } from "../lib/use-initial-focus";

/** Add or edit a footnote's text. Footnotes are numbered automatically in reading order. */
export function FootnoteDialog({
  initial,
  onClose,
  onSubmit,
  onRemove,
}: {
  initial?: string;
  onClose: () => void;
  onSubmit: (content: string) => void;
  onRemove?: () => void;
}) {
  const id = useId();
  const inputRef = useInitialFocus<HTMLTextAreaElement>();
  const [value, setValue] = useState(initial ?? "");
  const trimmed = value.trim();

  function submit() {
    if (!trimmed) return;
    onSubmit(trimmed);
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? "Edit footnote" : "Add footnote"}
      description="Footnotes are numbered automatically and listed under “Notes” at the end of the article."
      size="sm"
      footer={
        <>
          {onRemove ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger!"
              onClick={() => {
                onRemove();
                onClose();
              }}
            >
              Remove
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!trimmed}>
            {initial ? "Save" : "Add footnote"}
          </Button>
        </>
      }
    >
      <Field label="Note" htmlFor={id} aside={`${value.length}/2000`}>
        <Textarea
          id={id}
          ref={inputRef}
          value={value}
          maxLength={2000}
          rows={4}
          placeholder="Source, aside or clarification"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
        />
      </Field>
    </Dialog>
  );
}
