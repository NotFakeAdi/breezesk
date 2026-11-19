"use client";

/* eslint-disable @next/next/no-img-element -- admin preview */
import { useState, type ReactNode } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker";
import { Button } from "@/components/admin/ui";
import type { MediaItem } from "@/lib/media/service";
import { Icon } from "../../icons";

/** A single image chosen from the media library, with preview, replace and remove. */
export function ImageField({
  label,
  mediaId,
  item,
  onChange,
  hint,
  pickerTitle,
  aspect = "aspect-[16/9]",
}: {
  label: string;
  mediaId: string | null;
  item: MediaItem | undefined;
  onChange: (item: MediaItem | null) => void;
  hint?: ReactNode;
  pickerTitle: string;
  aspect?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1.5">
      <p className="label text-ink">{label}</p>
      {mediaId ? (
        <div className="border border-rule-soft">
          {item ? (
            <img src={item.url} alt={item.alt} className={`${aspect} w-full bg-paper-2 object-cover`} />
          ) : (
            <div className={`${aspect} flex w-full items-center justify-center bg-paper-2 px-4 text-center text-xs text-muted`}>
              Image selected (preview unavailable)
            </div>
          )}
          <div className="flex items-center gap-1 border-t border-rule-soft p-1.5">
            <span className="meta min-w-0 flex-1 truncate px-1 normal-case">{item?.filename ?? ""}</span>
            <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
              Replace
            </Button>
            <Button size="sm" variant="ghost" className="text-danger!" onClick={() => onChange(null)}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`${aspect} flex w-full flex-col items-center justify-center gap-2 border border-dashed border-rule-soft font-sans text-sm text-muted transition-colors hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
        >
          <Icon name="image" size={20} />
          Choose image
        </button>
      )}
      {hint ? <p className="text-[0.8125rem] leading-snug text-muted">{hint}</p> : null}
      <MediaPickerDialog open={open} onClose={() => setOpen(false)} title={pickerTitle} onSelect={([picked]) => picked && onChange(picked)} />
    </div>
  );
}
