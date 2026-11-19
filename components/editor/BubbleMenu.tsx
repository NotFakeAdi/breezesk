"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection, TextSelection, type EditorState } from "@tiptap/pm/state";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { requestEditorUi } from "./bridge";
import { Icon } from "./icons";
import { shortcutLabel } from "./lib/format";
import { useIsMac } from "./lib/platform";
import { ToolButton, ToolSeparator } from "./ui/ToolButton";

function shouldShow({ editor, state, from, to }: { editor: Editor; state: EditorState; from: number; to: number }) {
  if (!editor.isEditable || !editor.view.hasFocus()) return false;
  const { selection } = state;
  if (selection instanceof NodeSelection || editor.isActive("codeBlock")) return false;
  if (selection.empty) return editor.isActive("link");
  if (!(selection instanceof TextSelection)) return false;
  return state.doc.textBetween(from, to, " ").trim().length > 0;
}

/** Inline formatting on text selection; link details when the caret is inside a link. */
export function EditorBubbleMenu({ editor }: { editor: Editor | null }) {
  const mac = useIsMac();
  const k = (spec: string) => shortcutLabel(spec, mac);
  const s = useEditorState({
    editor,
    // Closure editor, not snapshot.editor (see Toolbar for why).
    selector: () => {
      const e = editor;
      return e && !e.isDestroyed
        ? {
            empty: e.state.selection.empty,
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            link: e.isActive("link"),
            highlight: e.isActive("highlight"),
            code: e.isActive("code"),
            href: String(e.getAttributes("link").href ?? ""),
          }
        : null;
    },
  });
  if (!editor || !s) return null;
  const chain = () => editor.chain().focus();

  return (
    <BubbleMenu
      editor={editor}
      shouldShow={shouldShow}
      options={{ placement: "top", offset: 8, flip: true, shift: { padding: 8 } }}
      className="z-50 flex items-center border border-ink bg-paper p-0.5 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.35)]"
    >
      {s.empty && s.link ? (
        <>
          <a
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex max-w-[16rem] items-center gap-1.5 truncate px-2 font-sans text-xs text-ink underline decoration-rule-soft underline-offset-2 hover:decoration-ink"
            title={s.href}
          >
            <span className="truncate">{s.href}</span>
            <Icon name="external" size={12} className="shrink-0" />
          </a>
          <ToolSeparator />
          <ToolButton label="Edit link" shortcut={k("Mod-k")} toggle={false} onClick={() => requestEditorUi(editor, { kind: "link" })}>
            <Icon name="link" />
          </ToolButton>
          <ToolButton label="Remove link" toggle={false} onClick={() => chain().extendMarkRange("link").unsetLink().run()}>
            <Icon name="unlink" />
          </ToolButton>
        </>
      ) : (
        <>
          <ToolButton label="Bold" shortcut={k("Mod-b")} active={s.bold} onClick={() => chain().toggleBold().run()}>
            <span className="font-serif text-[1rem] font-bold">B</span>
          </ToolButton>
          <ToolButton label="Italic" shortcut={k("Mod-i")} active={s.italic} onClick={() => chain().toggleItalic().run()}>
            <span className="font-serif text-[1rem] italic">I</span>
          </ToolButton>
          <ToolButton label="Link" shortcut={k("Mod-k")} active={s.link} onClick={() => requestEditorUi(editor, { kind: "link" })}>
            <Icon name="link" />
          </ToolButton>
          <ToolButton label="Highlight" shortcut={k("Mod-Shift-h")} active={s.highlight} onClick={() => chain().toggleHighlight().run()}>
            <Icon name="highlight" />
          </ToolButton>
          <ToolButton label="Inline code" shortcut={k("Mod-e")} active={s.code} onClick={() => chain().toggleCode().run()}>
            <Icon name="code" />
          </ToolButton>
        </>
      )}
    </BubbleMenu>
  );
}
