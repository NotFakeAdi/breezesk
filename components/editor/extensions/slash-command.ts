import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import { Suggestion } from "@tiptap/suggestion";
import { filterInsertItems, type InsertItem } from "../insert-items";
import { SlashMenu, type SlashMenuHandle, type SlashMenuProps } from "./SlashMenu";

const slashKey = new PluginKey("bskSlash");

/** "/" in an empty paragraph opens a filterable block menu. */
export const SlashCommand = Extension.create({
  name: "slashCommand",

  addProseMirrorPlugins() {
    return [
      Suggestion<InsertItem, InsertItem>({
        editor: this.editor,
        pluginKey: slashKey,
        char: "/",
        startOfLine: true,
        allowSpaces: false,
        decorationClass: "bsk-slash",
        allow: ({ state, range }) => {
          const $from = state.doc.resolve(range.from);
          const parent = $from.parent;
          if (parent.type.name !== "paragraph" || range.from !== $from.start()) return false;
          // Only when the paragraph contains nothing but the "/query" itself.
          return parent.textContent.length === range.to - range.from;
        },
        items: ({ query }) => filterInsertItems(query),
        command: ({ editor, range, props }) => {
          editor.chain().focus().deleteRange(range).run();
          props.run(editor);
        },
        render: () => {
          let renderer: ReactRenderer<SlashMenuHandle, SlashMenuProps> | null = null;
          let unmount: (() => void) | null = null;
          const toProps = (p: { items: InsertItem[]; query: string; command: (item: InsertItem) => void }): SlashMenuProps => ({
            items: p.items,
            query: p.query,
            command: p.command,
          });
          return {
            onStart: (props) => {
              renderer = new ReactRenderer(SlashMenu, { props: toProps(props), editor: props.editor });
              renderer.element.style.zIndex = "60";
              unmount = props.mount(renderer.element);
            },
            onUpdate: (props) => {
              renderer?.updateProps(toProps(props));
            },
            onKeyDown: ({ event }) => renderer?.ref?.onKeyDown(event) ?? false,
            onExit: () => {
              unmount?.();
              unmount = null;
              renderer?.destroy();
              renderer = null;
            },
          };
        },
      }),
    ];
  },
});
