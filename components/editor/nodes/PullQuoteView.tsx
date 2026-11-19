"use client";

import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";

export function PullQuoteView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const attribution = String(node.attrs.attribution ?? "");
  return (
    <NodeViewWrapper>
      <blockquote style={{ border: 0, padding: 0, fontStyle: "normal" }}>
        <NodeViewContent<"p"> as="p" />
      </blockquote>
      {editor.isEditable ? (
        <div contentEditable={false} className="mt-4 flex items-baseline justify-center gap-1 text-muted">
          <span aria-hidden className="label">
            —
          </span>
          <input
            className="bsk-bare-input label w-56! text-center"
            value={attribution}
            maxLength={300}
            placeholder="Attribution (optional)"
            aria-label="Pull quote attribution"
            onChange={(e) => updateAttributes({ attribution: e.target.value })}
          />
        </div>
      ) : attribution ? (
        <cite className="label text-muted">— {attribution}</cite>
      ) : null}
    </NodeViewWrapper>
  );
}
