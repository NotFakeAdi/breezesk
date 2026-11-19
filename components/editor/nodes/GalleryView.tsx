"use client";

/* eslint-disable @next/next/no-img-element -- editor previews use plain <img> */
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useState, type ReactNode } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker";
import { useToast } from "@/components/admin/toast";
import { cx } from "@/components/admin/ui";
import type { GalleryAttrs, GalleryImage } from "@/lib/content/types";
import { Icon } from "../icons";
import { galleryImageFromMedia } from "../lib/media";
import { Portal } from "../ui/Portal";
import { NodeAction, NodeToolbar } from "./NodeChrome";

/** Mirrors the server sanitiser's limit (lib/content/sanitize.ts). */
export const MAX_GALLERY_IMAGES = 24;

export function GalleryView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const a = node.attrs as GalleryAttrs;
  const images: GalleryImage[] = Array.isArray(a.images) ? a.images : [];
  const editable = editor.isEditable;
  const toast = useToast();
  const [picking, setPicking] = useState(false);

  function setImages(next: GalleryImage[]) {
    if (!next.length) deleteNode();
    else updateAttributes({ images: next });
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
  }

  return (
    <NodeViewWrapper className="group relative" data-selected={selected ? "true" : "false"}>
      <div className="relative">
        <div className={a.columns === 2 ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "grid grid-cols-2 gap-2 md:grid-cols-3"}>
          {images.map((img, i) => (
            <div key={`${img.mediaId ?? img.src}-${i}`} className="group/img relative overflow-hidden bg-paper-2">
              <img src={img.src} alt={img.alt} draggable={false} className="aspect-[4/3] w-full object-cover" />
              {editable ? (
                <div className="absolute inset-x-1 bottom-1 flex justify-end gap-px opacity-0 transition-opacity group-hover/img:opacity-100 group-focus-within/img:opacity-100">
                  <SmallButton label={`Move image ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <Icon name="arrowLeft" size={12} />
                  </SmallButton>
                  <SmallButton label={`Move image ${i + 1} later`} disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                    <Icon name="arrowLeft" size={12} className="rotate-180" />
                  </SmallButton>
                  <SmallButton label={`Remove image ${i + 1}`} onClick={() => setImages(images.filter((_, j) => j !== i))}>
                    <Icon name="close" size={12} />
                  </SmallButton>
                </div>
              ) : null}
              {editable && !img.alt ? (
                <span className="absolute left-1 top-1 border border-accent bg-paper px-1 font-sans text-[0.625rem] text-accent">
                  No alt
                </span>
              ) : null}
            </div>
          ))}
        </div>

        {editable ? (
          <NodeToolbar label={`Gallery · ${images.length}`}>
            <span role="group" aria-label="Columns" className="flex">
              <NodeAction label="Two columns" toggle active={a.columns === 2} onClick={() => updateAttributes({ columns: 2 })}>
                2 col
              </NodeAction>
              <NodeAction label="Three columns" toggle active={a.columns !== 2} onClick={() => updateAttributes({ columns: 3 })}>
                3 col
              </NodeAction>
            </span>
            <span aria-hidden className="h-4 w-px bg-rule-soft" />
            <NodeAction
              label="Add images"
              icon="plus"
              onClick={() => {
                if (images.length >= MAX_GALLERY_IMAGES) toast.show(`A gallery holds up to ${MAX_GALLERY_IMAGES} images.`, "error");
                else setPicking(true);
              }}
            />
            <NodeAction label="Remove gallery" icon="trash" danger onClick={deleteNode} />
          </NodeToolbar>
        ) : null}
      </div>

      {editable ? (
        <figcaption>
          <input
            className="bsk-bare-input"
            value={a.caption}
            maxLength={1000}
            placeholder="Add a caption for the gallery"
            aria-label="Gallery caption"
            onChange={(e) => updateAttributes({ caption: e.target.value })}
          />
        </figcaption>
      ) : a.caption ? (
        <figcaption>{a.caption}</figcaption>
      ) : null}

      {picking ? (
        <Portal>
          <MediaPickerDialog
            open
            multiple
            title="Add images to gallery"
            onClose={() => setPicking(false)}
            onSelect={(items) => {
              const room = MAX_GALLERY_IMAGES - images.length;
              if (items.length > room) toast.show(`Only the first ${room} images were added (limit ${MAX_GALLERY_IMAGES}).`, "info");
              setImages([...images, ...items.slice(0, room).map(galleryImageFromMedia)]);
            }}
          />
        </Portal>
      ) : null}
    </NodeViewWrapper>
  );
}

function SmallButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "inline-flex size-6 items-center justify-center border border-ink bg-paper text-ink hover:bg-ink hover:text-paper",
        "focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-30",
      )}
    >
      {children}
    </button>
  );
}
