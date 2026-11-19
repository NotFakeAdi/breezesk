"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { KeyboardEvent, ReactNode } from "react";
import { cx } from "@/components/admin/ui";
import { requestEditorUi } from "../bridge";
import { Icon } from "../icons";
import { INSERT_ITEMS } from "../insert-items";
import { shortcutLabel } from "../lib/format";
import { useIsMac } from "../lib/platform";
import { MenuButton, MenuItem, MenuLabel, MenuSeparator } from "../ui/Menu";
import { ToolButton, toolButtonClass, ToolSeparator } from "../ui/ToolButton";

type Block = "paragraph" | "h1" | "h2" | "h3" | "h4" | "other";

function snapshot(e: Editor) {
  const block: Block = e.isActive("heading", { level: 1 })
    ? "h1"
    : e.isActive("heading", { level: 2 })
      ? "h2"
      : e.isActive("heading", { level: 3 })
        ? "h3"
        : e.isActive("heading", { level: 4 })
          ? "h4"
          : e.isActive("paragraph")
            ? "paragraph"
            : "other";
  return {
    editable: e.isEditable,
    block,
    bold: e.isActive("bold"),
    italic: e.isActive("italic"),
    underline: e.isActive("underline"),
    strike: e.isActive("strike"),
    highlight: e.isActive("highlight"),
    code: e.isActive("code"),
    superscript: e.isActive("superscript"),
    subscript: e.isActive("subscript"),
    link: e.isActive("link"),
    bulletList: e.isActive("bulletList"),
    orderedList: e.isActive("orderedList"),
    blockquote: e.isActive("blockquote"),
    codeBlock: e.isActive("codeBlock"),
    align: e.isActive({ textAlign: "center" }) ? "center" : e.isActive({ textAlign: "right" }) ? "right" : "left",
    table: e.isActive("table"),
    language: e.isActive("codeBlock") ? String(e.getAttributes("codeBlock").language ?? "") : "",
    canUndo: e.can().undo(),
    canRedo: e.can().redo(),
    canUp: e.can().moveBlockUp(),
    canDown: e.can().moveBlockDown(),
  };
}

/** Moves focus between toolbar buttons with ←/→ (WAI-ARIA toolbar behaviour). */
function onToolbarKeyDown(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const target = e.target as HTMLElement;
  if (target.tagName !== "BUTTON") return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), select:not([disabled])"));
  const i = items.indexOf(target);
  if (i < 0) return;
  e.preventDefault();
  const next = items[(i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length];
  next?.focus();
  next?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/**
 * The formatting toolbar shared by the article editor and ContentEditor.
 * Horizontally scrollable on small screens. `children` renders extra items
 * at the end (none by default).
 */
export function EditorToolbar({ editor, className, children }: { editor: Editor | null; className?: string; children?: ReactNode }) {
  const mac = useIsMac();
  const k = (spec: string) => shortcutLabel(spec, mac);
  // Read `editor` from the closure, not the snapshot: Tiptap's snapshot keeps `editor: null`
  // until the first transaction after mount, which would leave the toolbar disabled.
  const s = useEditorState({ editor, selector: () => (editor && !editor.isDestroyed ? snapshot(editor) : null) });
  const off = !editor || !s || !s.editable;
  const chain = () => editor!.chain().focus();

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      onKeyDown={onToolbarKeyDown}
      className={cx("flex h-11 items-center gap-0.5 overflow-x-auto px-2 [scrollbar-width:thin]", className)}
    >
      <select
        aria-label="Text style"
        title="Text style"
        disabled={off}
        value={s?.block ?? "paragraph"}
        onChange={(e) => {
          const v = e.target.value as Block;
          if (v === "paragraph") chain().setParagraph().run();
          else if (v !== "other") chain().setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 }).run();
        }}
        className="h-8 shrink-0 border border-transparent bg-transparent pl-1.5 pr-1 font-sans text-[0.8125rem] text-ink hover:border-rule-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
      >
        <option value="paragraph">Paragraph</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
        <option value="h4">Heading 4</option>
        {s?.block === "other" ? (
          <option value="other" disabled>
            —
          </option>
        ) : null}
      </select>

      <ToolSeparator />
      <ToolButton label="Bold" shortcut={k("Mod-b")} active={s?.bold} disabled={off} onClick={() => chain().toggleBold().run()}>
        <span className="font-serif text-[1rem] font-bold">B</span>
      </ToolButton>
      <ToolButton label="Italic" shortcut={k("Mod-i")} active={s?.italic} disabled={off} onClick={() => chain().toggleItalic().run()}>
        <span className="font-serif text-[1rem] italic">I</span>
      </ToolButton>
      <ToolButton
        label="Underline"
        shortcut={k("Mod-u")}
        active={s?.underline}
        disabled={off}
        onClick={() => chain().toggleUnderline().run()}
      >
        <span className="font-serif text-[1rem] underline underline-offset-2">U</span>
      </ToolButton>
      <ToolButton
        label="Strikethrough"
        shortcut={k("Mod-Shift-s")}
        active={s?.strike}
        disabled={off}
        onClick={() => chain().toggleStrike().run()}
      >
        <span className="font-serif text-[1rem] line-through">S</span>
      </ToolButton>
      <ToolButton
        label="Highlight"
        shortcut={k("Mod-Shift-h")}
        active={s?.highlight}
        disabled={off}
        onClick={() => chain().toggleHighlight().run()}
      >
        <Icon name="highlight" />
      </ToolButton>
      <ToolButton label="Inline code" shortcut={k("Mod-e")} active={s?.code} disabled={off} onClick={() => chain().toggleCode().run()}>
        <Icon name="code" />
      </ToolButton>
      <ToolButton
        label="Superscript"
        shortcut={k("Mod-.")}
        active={s?.superscript}
        disabled={off}
        onClick={() => chain().toggleSuperscript().run()}
      >
        <span className="font-serif text-[0.95rem]">
          x<sup className="text-[0.6em]">2</sup>
        </span>
      </ToolButton>
      <ToolButton
        label="Subscript"
        shortcut={k("Mod-,")}
        active={s?.subscript}
        disabled={off}
        onClick={() => chain().toggleSubscript().run()}
      >
        <span className="font-serif text-[0.95rem]">
          x<sub className="text-[0.6em]">2</sub>
        </span>
      </ToolButton>
      <ToolButton
        label={s?.link ? "Edit link" : "Link"}
        shortcut={k("Mod-k")}
        active={s?.link}
        disabled={off}
        onClick={() => requestEditorUi(editor!, { kind: "link" })}
      >
        <Icon name="link" />
      </ToolButton>

      <ToolSeparator />
      <ToolButton
        label="Bulleted list"
        shortcut={k("Mod-Shift-8")}
        active={s?.bulletList}
        disabled={off}
        onClick={() => chain().toggleBulletList().run()}
      >
        <Icon name="bulletList" />
      </ToolButton>
      <ToolButton
        label="Numbered list"
        shortcut={k("Mod-Shift-7")}
        active={s?.orderedList}
        disabled={off}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <Icon name="orderedList" />
      </ToolButton>
      <ToolButton
        label="Quote"
        shortcut={k("Mod-Shift-b")}
        active={s?.blockquote}
        disabled={off}
        onClick={() => chain().toggleBlockquote().run()}
      >
        <Icon name="quote" />
      </ToolButton>

      <ToolSeparator />
      <ToolButton
        label="Align left"
        shortcut={k("Mod-Shift-l")}
        active={s?.align === "left"}
        disabled={off}
        onClick={() => chain().unsetTextAlign().run()}
      >
        <Icon name="alignLeft" />
      </ToolButton>
      <ToolButton
        label="Align centre"
        shortcut={k("Mod-Shift-e")}
        active={s?.align === "center"}
        disabled={off}
        onClick={() => chain().setTextAlign("center").run()}
      >
        <Icon name="alignCenter" />
      </ToolButton>
      <ToolButton
        label="Align right"
        shortcut={k("Mod-Shift-r")}
        active={s?.align === "right"}
        disabled={off}
        onClick={() => chain().setTextAlign("right").run()}
      >
        <Icon name="alignRight" />
      </ToolButton>

      <ToolSeparator />
      <ToolButton
        label="Code block"
        shortcut={k("Mod-Alt-c")}
        active={s?.codeBlock}
        disabled={off}
        onClick={() => chain().toggleCodeBlock().run()}
      >
        <Icon name="codeBlock" />
      </ToolButton>
      {s?.codeBlock ? (
        <input
          aria-label="Code language"
          title="Code language (e.g. ts, python)"
          placeholder="language"
          value={s.language}
          maxLength={20}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (v === "" || /^[a-z0-9+#-]{1,20}$/i.test(v)) editor!.commands.updateAttributes("codeBlock", { language: v || null });
          }}
          className="h-7 w-24 shrink-0 border border-rule-soft bg-paper px-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
        />
      ) : null}
      <ToolButton label="Divider" toggle={false} disabled={off} onClick={() => chain().setHorizontalRule().run()}>
        <Icon name="divider" />
      </ToolButton>
      <ToolButton
        label="Insert table"
        toggle={false}
        disabled={off}
        onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      >
        <Icon name="table" />
      </ToolButton>
      {s?.table ? <TableMenu editor={editor!} /> : null}

      <ToolSeparator />
      <ToolButton label="Undo" shortcut={k("Mod-z")} toggle={false} disabled={off || !s?.canUndo} onClick={() => chain().undo().run()}>
        <Icon name="undo" />
      </ToolButton>
      <ToolButton
        label="Redo"
        shortcut={k("Mod-Shift-z")}
        toggle={false}
        disabled={off || !s?.canRedo}
        onClick={() => chain().redo().run()}
      >
        <Icon name="redo" />
      </ToolButton>
      <ToolButton
        label="Move block up"
        shortcut={k("Alt-ArrowUp")}
        toggle={false}
        disabled={off || !s?.canUp}
        onClick={() => chain().moveBlockUp().run()}
      >
        <Icon name="arrowUp" />
      </ToolButton>
      <ToolButton
        label="Move block down"
        shortcut={k("Alt-ArrowDown")}
        toggle={false}
        disabled={off || !s?.canDown}
        onClick={() => chain().moveBlockDown().run()}
      >
        <Icon name="arrowDown" />
      </ToolButton>

      <ToolSeparator />
      <MenuButton
        label="Insert"
        title="Insert block (or type / on an empty line)"
        disabled={off}
        placement="bottom-start"
        className={cx(toolButtonClass(), "gap-1.5 px-2")}
        menuClassName="w-72"
        button={
          <>
            <Icon name="plus" size={14} />
            <span>Insert</span>
            <Icon name="chevronDown" size={12} />
          </>
        }
      >
        {(["Text", "Blocks", "Media"] as const).map((group, gi) => (
          <div key={group}>
            {gi ? <MenuSeparator /> : null}
            <MenuLabel>{group}</MenuLabel>
            {INSERT_ITEMS.filter((i) => i.group === group).map((item) => (
              <MenuItem key={item.id} icon={<Icon name={item.icon} size={14} />} description={item.hint} onSelect={() => item.run(editor!)}>
                {item.label}
              </MenuItem>
            ))}
          </div>
        ))}
      </MenuButton>
      {children}
    </div>
  );
}

function TableMenu({ editor }: { editor: Editor }) {
  const run = (fn: (c: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => fn(editor.chain().focus()).run();
  return (
    <MenuButton
      label="Table options"
      placement="bottom-start"
      className={cx(toolButtonClass(true), "gap-1 px-2")}
      button={
        <>
          <span>Table</span>
          <Icon name="chevronDown" size={12} />
        </>
      }
    >
      <MenuItem onSelect={() => run((c) => c.addRowBefore())} disabled={!editor.can().addRowBefore()}>
        Insert row above
      </MenuItem>
      <MenuItem onSelect={() => run((c) => c.addRowAfter())} disabled={!editor.can().addRowAfter()}>
        Insert row below
      </MenuItem>
      <MenuItem onSelect={() => run((c) => c.addColumnBefore())} disabled={!editor.can().addColumnBefore()}>
        Insert column left
      </MenuItem>
      <MenuItem onSelect={() => run((c) => c.addColumnAfter())} disabled={!editor.can().addColumnAfter()}>
        Insert column right
      </MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => run((c) => c.toggleHeaderRow())} disabled={!editor.can().toggleHeaderRow()}>
        Toggle header row
      </MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => run((c) => c.deleteRow())} disabled={!editor.can().deleteRow()} danger>
        Delete row
      </MenuItem>
      <MenuItem onSelect={() => run((c) => c.deleteColumn())} disabled={!editor.can().deleteColumn()} danger>
        Delete column
      </MenuItem>
      <MenuItem onSelect={() => run((c) => c.deleteTable())} danger>
        Delete table
      </MenuItem>
    </MenuButton>
  );
}
