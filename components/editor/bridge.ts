import type { Editor } from "@tiptap/core";

/**
 * A tiny bridge between Tiptap (slash command, keyboard shortcuts, paste
 * handlers — all outside React) and the React UI that owns dialogs and
 * toasts. The host component (`EditorDialogs`) connects a handler per editor.
 */

export type UiRequest =
  | { kind: "image" }
  | { kind: "gallery" }
  | { kind: "embed" }
  | { kind: "chart" }
  | { kind: "footnote" }
  | { kind: "link" };

export type UiEvent = UiRequest | { kind: "toast"; message: string; tone?: "info" | "success" | "error" };

const handlers = new WeakMap<Editor, (event: UiEvent) => void>();

export function connectEditorUi(editor: Editor, handler: (event: UiEvent) => void): () => void {
  handlers.set(editor, handler);
  return () => {
    if (handlers.get(editor) === handler) handlers.delete(editor);
  };
}

export function requestEditorUi(editor: Editor, event: UiEvent): boolean {
  const handler = handlers.get(editor);
  if (!handler) return false;
  handler(event);
  return true;
}
