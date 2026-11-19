"use client";

/* eslint-disable @next/next/no-img-element -- YouTube thumbnail placeholder (no third-party iframes in the editor) */
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useState } from "react";
import { embedThumbnail, PROVIDER_LABEL, TRADINGVIEW_INTERVALS } from "@/lib/content/embeds";
import type { EmbedAttrs } from "@/lib/content/types";
import { EmbedDialog, INTERVAL_LABELS } from "../dialogs/EmbedDialog";
import { Icon } from "../icons";
import { Portal } from "../ui/Portal";
import { NodeAction, NodeToolbar } from "./NodeChrome";

export function EmbedView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const a = node.attrs as EmbedAttrs;
  const editable = editor.isEditable;
  const [editing, setEditing] = useState(false);
  const thumb = embedThumbnail(a.provider, a.embedId);
  const label = PROVIDER_LABEL[a.provider] ?? "Embed";

  return (
    <NodeViewWrapper className="group relative" data-selected={selected ? "true" : "false"}>
      <div className="relative aspect-video overflow-hidden bg-ink text-paper">
        {thumb ? <img src={thumb} alt="" draggable={false} className="absolute inset-0 size-full object-cover opacity-80" /> : null}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center font-sans">
          <span className="flex size-14 items-center justify-center border border-paper/70 bg-ink/70">
            <Icon name={a.provider === "tradingview" ? "chart" : "embed"} size={22} />
          </span>
          <span className="label">{label}</span>
          <span className="font-mono text-xs tracking-wide text-paper/80">
            {a.embedId}
            {a.provider === "tradingview" ? ` · ${INTERVAL_LABELS[a.interval as keyof typeof INTERVAL_LABELS] ?? a.interval}` : ""}
          </span>
          <span className="text-[0.6875rem] text-paper/60">Loads on the published page when a reader clicks play.</span>
        </div>

        {editable ? (
          <NodeToolbar label={label}>
            {a.provider === "tradingview" ? (
              <select
                aria-label="Chart interval"
                value={a.interval}
                onChange={(e) => updateAttributes({ interval: e.target.value })}
                className="h-7 border-0 bg-paper px-1.5 font-sans text-xs text-ink focus-visible:outline-2 focus-visible:outline-accent"
              >
                {TRADINGVIEW_INTERVALS.map((iv) => (
                  <option key={iv} value={iv}>
                    {INTERVAL_LABELS[iv]}
                  </option>
                ))}
              </select>
            ) : null}
            <NodeAction label="Edit embed" onClick={() => setEditing(true)}>
              Edit
            </NodeAction>
            <NodeAction label="Remove embed" icon="trash" danger onClick={deleteNode} />
          </NodeToolbar>
        ) : null}
      </div>

      {editable ? (
        <figcaption>
          <input
            className="bsk-bare-input"
            value={a.caption}
            maxLength={1000}
            placeholder="Add a caption"
            aria-label="Embed caption"
            onChange={(e) => updateAttributes({ caption: e.target.value })}
          />
        </figcaption>
      ) : a.caption ? (
        <figcaption>{a.caption}</figcaption>
      ) : null}

      {editing ? (
        <Portal>
          <EmbedDialog initial={a} onClose={() => setEditing(false)} onSubmit={(next) => updateAttributes(next)} />
        </Portal>
      ) : null}
    </NodeViewWrapper>
  );
}
