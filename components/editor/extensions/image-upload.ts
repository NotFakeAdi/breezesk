import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { MediaItem } from "@/lib/media/service";
import { uploadImage } from "@/lib/media/upload-client";
import { requestEditorUi } from "../bridge";
import { figureFromMedia } from "../lib/media";

/**
 * Paste or drop image files into the editor: each file gets an in-document
 * "Uploading…" placeholder (a widget decoration that follows edits), is
 * uploaded through the media pipeline, then replaced by a `figure`.
 */

type UploadFn = (file: File, onProgress?: (fraction: number) => void) => Promise<MediaItem>;
type Action = { add: { id: string; pos: number; element: HTMLElement } } | { remove: { id: string } };

const uploadKey = new PluginKey<DecorationSet>("bskImageUpload");
const ACCEPTED = /^image\/(jpeg|png|webp|avif|gif)$/;

function findPlaceholder(state: EditorState, id: string): number | null {
  const set = uploadKey.getState(state);
  const found = set?.find(undefined, undefined, (spec) => spec.id === id);
  return found?.length ? found[0].from : null;
}

/** Top-level boundary to insert at: before an empty paragraph (so it stays below), else after the current block. */
function insertionPos(state: EditorState, pos: number): number {
  const $pos = state.doc.resolve(Math.max(0, Math.min(pos, state.doc.content.size)));
  if ($pos.depth === 0) return $pos.pos;
  const block = $pos.node(1);
  if (block.type.name === "paragraph" && block.content.size === 0) return $pos.before(1);
  return $pos.after(1);
}

function placeholder(name: string) {
  const element = document.createElement("div");
  element.contentEditable = "false";
  element.setAttribute("role", "status");
  element.className =
    "my-6 flex items-center gap-3 border border-dashed border-rule-soft bg-paper-2 px-4 py-6 font-sans text-sm text-muted";
  const label = document.createElement("span");
  label.className = "label text-ink";
  label.textContent = "Uploading…";
  const file = document.createElement("span");
  file.className = "min-w-0 flex-1 truncate";
  file.textContent = name;
  const pct = document.createElement("span");
  pct.className = "meta tabular";
  pct.textContent = "0%";
  element.append(label, file, pct);
  return {
    element,
    progress(fraction: number) {
      pct.textContent = `${Math.round(fraction * 100)}%`;
      if (fraction >= 1) label.textContent = "Processing…";
    },
  };
}

function imageFiles(data: DataTransfer | null): { accepted: File[]; rejected: File[] } {
  const files = Array.from(data?.files ?? []).filter((f) => f.type.startsWith("image/"));
  return { accepted: files.filter((f) => ACCEPTED.test(f.type)), rejected: files.filter((f) => !ACCEPTED.test(f.type)) };
}

function startUploads(editor: Editor, view: EditorView, files: File[], pos: number, upload: UploadFn) {
  for (const file of files) {
    const id = `upload-${Math.random().toString(36).slice(2)}`;
    const ui = placeholder(file.name);
    view.dispatch(view.state.tr.setMeta(uploadKey, { add: { id, pos, element: ui.element } } satisfies Action));

    upload(file, ui.progress)
      .then((item) => {
        if (view.isDestroyed) return;
        const at = findPlaceholder(view.state, id);
        const tr = view.state.tr.setMeta(uploadKey, { remove: { id } } satisfies Action);
        if (at !== null) {
          try {
            tr.insert(at, view.state.schema.nodes.figure.create(figureFromMedia(item)));
          } catch {
            /* the surrounding content changed shape; drop the insert rather than corrupt the doc */
          }
        }
        view.dispatch(tr);
      })
      .catch((err: unknown) => {
        if (view.isDestroyed) return;
        view.dispatch(view.state.tr.setMeta(uploadKey, { remove: { id } } satisfies Action));
        requestEditorUi(editor, {
          kind: "toast",
          tone: "error",
          message: `${file.name}: ${err instanceof Error ? err.message : "Upload failed."}`,
        });
      });
  }
}

export const ImageUpload = Extension.create<{ upload: UploadFn }>({
  name: "bskImageUpload",

  addOptions() {
    return { upload: uploadImage };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const upload = this.options.upload;
    const reject = (files: File[]) =>
      requestEditorUi(editor, {
        kind: "toast",
        tone: "error",
        message: `${files.map((f) => f.name).join(", ")}: unsupported image type. Use JPEG, PNG, WebP, AVIF or GIF.`,
      });

    return [
      new Plugin<DecorationSet>({
        key: uploadKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            let next = set.map(tr.mapping, tr.doc);
            const action = tr.getMeta(uploadKey) as Action | undefined;
            if (action && "add" in action) {
              const deco = Decoration.widget(action.add.pos, action.add.element, { id: action.add.id, side: 1 });
              next = next.add(tr.doc, [deco]);
            } else if (action && "remove" in action) {
              next = next.remove(next.find(undefined, undefined, (spec) => spec.id === action.remove.id));
            }
            return next;
          },
        },
        props: {
          decorations(state) {
            return uploadKey.getState(state);
          },
          handlePaste(view, event) {
            const { accepted, rejected } = imageFiles(event.clipboardData);
            if (!accepted.length && !rejected.length) return false;
            // Rich clipboard content (e.g. from a word processor) carries text too — let it paste normally.
            if (event.clipboardData?.getData("text/plain")) return false;
            event.preventDefault();
            if (rejected.length) reject(rejected);
            if (accepted.length) startUploads(editor, view, accepted, insertionPos(view.state, view.state.selection.from), upload);
            return true;
          },
          handleDrop(view, event, _slice, moved) {
            if (moved) return false;
            const { accepted, rejected } = imageFiles(event.dataTransfer);
            if (!accepted.length && !rejected.length) return false;
            event.preventDefault();
            if (rejected.length) reject(rejected);
            if (accepted.length) {
              const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
              startUploads(editor, view, accepted, insertionPos(view.state, at?.pos ?? view.state.selection.from), upload);
            }
            return true;
          },
        },
      }),
    ];
  },
});
