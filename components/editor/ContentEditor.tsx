"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/admin/ui";
import type { JSONContent } from "@/lib/content/types";
import { EditorBubbleMenu } from "./BubbleMenu";
import { EditorDialogs } from "./EditorDialogs";
import { createExtensions } from "./extensions";
import { SURFACE_COMPACT_CLASS } from "./surface";
import { EditorToolbar } from "./toolbar/Toolbar";

/**
 * Standalone rich-text editor with the same nodes, toolbar, slash menu,
 * bubble menu and image handling as the article editor — minus the article
 * sidebar and saving. The parent owns persistence: `onChange` receives the
 * Tiptap JSON document after every edit.
 *
 * `initialContent` is read once on mount; remount (e.g. with a `key`) to load
 * a different document.
 */
export function ContentEditor({
  initialContent,
  onChange,
  placeholder,
  className,
}: {
  initialContent: JSONContent;
  onChange: (doc: JSONContent) => void;
  placeholder?: string;
  className?: string;
}) {
  const [extensions] = useState(() => createExtensions({ placeholder }));
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: initialContent,
    editorProps: { attributes: { class: SURFACE_COMPACT_CLASS, "aria-label": placeholder ?? "Content" } },
  });

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!editor) return;
    // Plain-object copy: ProseMirror attrs have a null prototype, which Server Actions can't receive.
    const handle = () => onChangeRef.current(JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent);
    editor.on("update", handle);
    return () => {
      editor.off("update", handle);
    };
  }, [editor]);

  return (
    <div className={cx("border border-rule-soft bg-paper", className)}>
      <div className="sticky top-0 z-10 border-b border-rule-soft bg-paper">
        <EditorToolbar editor={editor} />
      </div>
      <div className="px-4 py-8 sm:px-8">
        {editor ? null : <p className="font-sans text-sm text-muted">Loading editor…</p>}
        <EditorContent editor={editor} />
      </div>
      <EditorBubbleMenu editor={editor} />
      <EditorDialogs editor={editor} />
    </div>
  );
}
