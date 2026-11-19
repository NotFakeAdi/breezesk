import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { CalloutView } from "./CalloutView";

const VARIANTS = new Set(["note", "insight", "warning", "trade"]);

/** Boxed aside containing blocks. Contract: `callout` with attr `variant`, content "block+". */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: "note",
        parseHTML: (el: HTMLElement) => {
          const v = el.getAttribute("data-variant");
          return v && VARIANTS.has(v) ? v : "note";
        },
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-variant": String(attrs.variant ?? "note") }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'aside[data-bsk="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { "data-bsk": "callout", class: "callout" }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView, {
      as: "aside",
      className: "callout",
      attrs: ({ node }) => ({ "data-variant": String(node.attrs.variant ?? "note") }),
    });
  },
});
