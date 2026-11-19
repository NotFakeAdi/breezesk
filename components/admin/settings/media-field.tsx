"use client";

/* eslint-disable @next/next/no-img-element -- admin previews are plain <img> for instant display */
import { useId, useState, type ReactNode } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker";
import { Button, cx } from "@/components/admin/ui";
import type { MediaItem } from "@/lib/media/service";

/**
 * An image setting (portrait, default social image): preview, choose or
 * replace from the media library (with upload), and remove.
 */
export function MediaField({
  label,
  hint,
  value,
  onChange,
  aspectClass = "aspect-[4/3]",
  emptyText = "No image chosen.",
  pickerTitle,
  warning,
}: {
  label: string;
  hint?: ReactNode;
  value: MediaItem | null;
  onChange: (item: MediaItem | null) => void;
  aspectClass?: string;
  emptyText?: string;
  pickerTitle?: string;
  warning?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined} className="space-y-1.5">
      <p id={`${id}-label`} className="label text-ink">
        {label}
      </p>
      <div className="flex flex-col gap-4 border border-rule-soft p-3 sm:flex-row sm:items-start">
        <div className={cx("w-full shrink-0 overflow-hidden bg-paper-2 sm:w-40", aspectClass)}>
          {value ? (
            <img src={value.url} alt={value.alt || ""} className="size-full object-cover" />
          ) : (
            <span className="meta grid size-full place-items-center p-3 text-center">No image</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          {value ? (
            <div className="space-y-0.5">
              <p className="truncate text-sm text-ink">{value.filename}</p>
              <p className="meta">
                {value.width && value.height ? `${value.width}×${value.height}` : "Unknown size"}
                {value.alt ? "" : " · no alt text"}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted">{emptyText}</p>
          )}
          {warning ? <p className="text-[0.8125rem] text-accent">{warning}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setOpen(true)}>
              {value ? "Replace image" : "Choose image"}
            </Button>
            {value ? (
              <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-[0.8125rem] leading-snug text-muted">
          {hint}
        </p>
      ) : null}
      <MediaPickerDialog
        open={open}
        onClose={() => setOpen(false)}
        onSelect={(items) => {
          if (items[0]) onChange(items[0]);
        }}
        title={pickerTitle ?? `Choose ${label.toLowerCase()}`}
      />
    </div>
  );
}
