"use client";

/* eslint-disable @next/next/no-img-element -- editor previews use plain <img> (no optimisation needed while writing) */
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useState } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker";
import { cx } from "@/components/admin/ui";
import type { FigureAlign, FigureAttrs } from "@/lib/content/types";
import { Icon } from "../icons";
import { figureFromMedia } from "../lib/media";
import { Portal } from "../ui/Portal";
import { NodeAction, NodeToolbar } from "./NodeChrome";

const ALIGNS: { value: FigureAlign; label: string; title: string }[] = [
  { value: "center", label: "Inline", title: "Text width" },
  { value: "wide", label: "Wide", title: "Wider than the text" },
  { value: "full", label: "Full", title: "Edge to edge" },
  { value: "left", label: "Left", title: "Float left (large screens)" },
  { value: "right", label: "Right", title: "Float right (large screens)" },
];

export function FigureView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const a = node.attrs as FigureAttrs;
  const editable = editor.isEditable;
  const [picking, setPicking] = useState(false);
  const missingAlt = !a.alt.trim();

  return (
    <NodeViewWrapper className="group relative" data-selected={selected ? "true" : "false"}>
      <div className="relative bg-paper-2">
        {a.src ? (
          <img
            src={a.src}
            alt={a.alt}
            width={a.width ?? undefined}
            height={a.height ?? undefined}
            draggable={false}
            className="block h-auto w-full"
          />
        ) : (
          <div className="flex aspect-[16/9] items-center justify-center font-sans text-sm text-muted">Image missing</div>
        )}

        {editable && missingAlt ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 border border-accent bg-paper px-1.5 py-0.5 font-sans text-[0.6875rem] text-accent">
            <Icon name="warning" size={12} />
            No alt text
          </span>
        ) : null}

        {editable ? (
          <NodeToolbar label="Image">
            <span role="group" aria-label="Image width" className="flex">
              {ALIGNS.map((o) => (
                <NodeAction
                  key={o.value}
                  label={`${o.label} — ${o.title}`}
                  toggle
                  active={a.align === o.value}
                  onClick={() => updateAttributes({ align: o.value })}
                >
                  {o.label}
                </NodeAction>
              ))}
            </span>
            <span aria-hidden className="h-4 w-px bg-rule-soft" />
            <NodeAction label="Replace image" icon="replace" onClick={() => setPicking(true)} />
            <NodeAction label="Remove image" icon="trash" danger onClick={deleteNode} />
          </NodeToolbar>
        ) : null}
      </div>

      {editable ? (
        <>
          <figcaption className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <input
              className="bsk-bare-input min-w-[12rem] flex-1"
              value={a.caption}
              maxLength={1000}
              placeholder="Add a caption"
              aria-label="Caption"
              onChange={(e) => updateAttributes({ caption: e.target.value })}
            />
            <input
              className="bsk-bare-input credit w-40! shrink-0 text-right"
              value={a.credit}
              maxLength={300}
              placeholder="Credit"
              aria-label="Image credit"
              onChange={(e) => updateAttributes({ credit: e.target.value })}
            />
          </figcaption>
          <label
            className={cx(
              "mt-2 items-center gap-2 border-t border-rule-soft pt-2 font-sans text-[0.75rem]",
              missingAlt ? "flex text-accent" : "hidden text-muted group-focus-within:flex group-data-[selected=true]:flex",
            )}
          >
            <span className="label shrink-0">Alt text</span>
            <input
              className="bsk-bare-input text-ink"
              value={a.alt}
              maxLength={500}
              placeholder="Describe the image for people using screen readers"
              onChange={(e) => updateAttributes({ alt: e.target.value })}
            />
          </label>
        </>
      ) : a.caption || a.credit ? (
        <figcaption>
          {a.caption}
          {a.credit ? <span className="credit">{a.credit}</span> : null}
        </figcaption>
      ) : null}

      {picking ? (
        <Portal>
          <MediaPickerDialog
            open
            title="Replace image"
            onClose={() => setPicking(false)}
            onSelect={([item]) => {
              if (!item) return;
              const next = figureFromMedia(item, a.align);
              updateAttributes({
                mediaId: next.mediaId,
                src: next.src,
                width: next.width,
                height: next.height,
                alt: a.alt || next.alt,
                credit: a.credit || next.credit,
              });
            }}
          />
        </Portal>
      ) : null}
    </NodeViewWrapper>
  );
}
