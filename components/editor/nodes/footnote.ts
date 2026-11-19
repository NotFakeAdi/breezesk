import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { FootnoteView } from "./FootnoteView";

/** Inline footnote marker. Contract: inline atom `footnote` with attr `content` (plain text). */
export const Footnote = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      content: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-content") ?? "",
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-content": String(attrs.content ?? "") }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'sup[data-bsk="footnote"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["sup", mergeAttributes(HTMLAttributes, { "data-bsk": "footnote", class: "fn" }), "*"];
  },

  renderText() {
    return "";
  },

  addNodeView() {
    return ReactNodeViewRenderer(FootnoteView, { as: "sup", className: "fn" });
  },
});
