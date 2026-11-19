"use client";

import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import type { CalloutVariant } from "@/lib/content/types";

/** Same labels as the public renderer (components/content/RichContent.tsx). */
export const CALLOUT_LABELS: Record<CalloutVariant, string> = {
  note: "Note",
  insight: "Insight",
  warning: "Caution",
  trade: "Trade idea",
};

export function CalloutView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const variant = (node.attrs.variant as CalloutVariant) ?? "note";
  return (
    <NodeViewWrapper>
      <div contentEditable={false} className="flex items-center gap-2" style={{ fontFamily: "var(--font-sans)" }}>
        {editor.isEditable ? (
          <select
            aria-label="Callout type"
            value={variant}
            onChange={(e) => updateAttributes({ variant: e.target.value })}
            className="label -ml-1 cursor-pointer border border-transparent bg-transparent px-1 py-0.5 text-ink hover:border-rule-soft focus-visible:outline-2 focus-visible:outline-accent"
          >
            {(Object.keys(CALLOUT_LABELS) as CalloutVariant[]).map((v) => (
              <option key={v} value={v}>
                {CALLOUT_LABELS[v]}
              </option>
            ))}
          </select>
        ) : (
          <p className="label text-ink">{CALLOUT_LABELS[variant]}</p>
        )}
      </div>
      <NodeViewContent className="mt-[0.7em]" />
    </NodeViewWrapper>
  );
}
