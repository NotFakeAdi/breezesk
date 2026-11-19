"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useState } from "react";
import { FootnoteDialog } from "../dialogs/FootnoteDialog";
import { Portal } from "../ui/Portal";

/**
 * Superscript marker numbered with a CSS counter (document order, like the
 * public page). Clicking it opens a small dialog to edit or remove the note.
 */
export function FootnoteView({ node, updateAttributes, deleteNode, editor }: ReactNodeViewProps) {
  const content = String(node.attrs.content ?? "");
  const [editing, setEditing] = useState(false);
  return (
    <NodeViewWrapper as="span">
      <button
        type="button"
        className="bsk-fn-marker"
        title={content}
        aria-label={`Footnote: ${content || "empty"}`}
        onClick={() => {
          if (editor.isEditable) setEditing(true);
        }}
      />
      {editing ? (
        <Portal>
          <FootnoteDialog
            initial={content}
            onClose={() => setEditing(false)}
            onSubmit={(next) => updateAttributes({ content: next })}
            onRemove={deleteNode}
          />
        </Portal>
      ) : null}
    </NodeViewWrapper>
  );
}
