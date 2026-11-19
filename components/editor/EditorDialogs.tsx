"use client";

import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker";
import { useToast } from "@/components/admin/toast";
import { connectEditorUi, type UiRequest } from "./bridge";
import { ChartDialog } from "./dialogs/ChartDialog";
import { EmbedDialog } from "./dialogs/EmbedDialog";
import { FootnoteDialog } from "./dialogs/FootnoteDialog";
import { LinkDialog } from "./dialogs/LinkDialog";
import { figureFromMedia, galleryImageFromMedia } from "./lib/media";

/**
 * Hosts the insert dialogs requested by the slash menu, the toolbar and
 * keyboard shortcuts (via the editor UI bridge), and routes toasts raised
 * from inside Tiptap plugins.
 */
export function EditorDialogs({ editor }: { editor: Editor | null }) {
  const toast = useToast();
  const [request, setRequest] = useState<UiRequest | null>(null);

  useEffect(() => {
    if (!editor) return;
    return connectEditorUi(editor, (event) => {
      if (event.kind === "toast") toast.show(event.message, event.tone);
      else setRequest(event);
    });
  }, [editor, toast]);

  if (!editor) return null;

  const close = () => {
    setRequest(null);
    requestAnimationFrame(() => {
      if (!editor.isDestroyed) editor.commands.focus();
    });
  };
  const kind = request?.kind;

  return (
    <>
      <MediaPickerDialog
        open={kind === "image" || kind === "gallery"}
        multiple={kind === "gallery"}
        title={kind === "gallery" ? "Choose images for the gallery" : "Insert image"}
        onClose={close}
        onSelect={(items) => {
          if (!items.length) return;
          if (kind === "gallery") {
            editor
              .chain()
              .focus()
              .insertContent({
                type: "gallery",
                attrs: { images: items.slice(0, 24).map(galleryImageFromMedia), caption: "", columns: items.length === 2 || items.length === 4 ? 2 : 3 },
              })
              .run();
          } else {
            editor.chain().focus().insertContent({ type: "figure", attrs: figureFromMedia(items[0]) }).run();
          }
        }}
      />
      {kind === "embed" ? (
        <EmbedDialog onClose={close} onSubmit={(attrs) => editor.chain().focus().insertContent({ type: "embed", attrs }).run()} />
      ) : null}
      {kind === "chart" ? (
        <ChartDialog onClose={close} onSubmit={(attrs) => editor.chain().focus().insertContent({ type: "chart", attrs }).run()} />
      ) : null}
      {kind === "footnote" ? (
        <FootnoteDialog
          onClose={close}
          onSubmit={(content) => editor.chain().focus().insertContent({ type: "footnote", attrs: { content } }).run()}
        />
      ) : null}
      {kind === "link" ? <LinkDialog editor={editor} onClose={close} /> : null}
    </>
  );
}
