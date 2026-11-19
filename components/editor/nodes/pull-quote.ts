import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { PullQuoteView } from "./PullQuoteView";

/** Large display quote. Contract: `pullQuote` with attr `attribution`, content "inline*". */
export const PullQuote = Node.create({
  name: "pullQuote",
  group: "block",
  content: "inline*",
  defining: true,

  addAttributes() {
    return {
      attribution: {
        default: "",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-attribution") ?? "",
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-attribution": String(attrs.attribution ?? "") }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'figure[data-bsk="pullQuote"]', contentElement: "p" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-bsk": "pullQuote", class: "pull-quote" }),
      ["blockquote", ["p", 0]],
      ["cite", String(node.attrs.attribution ?? "")],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PullQuoteView, { as: "figure", className: "pull-quote", contentDOMElementTag: "span" });
  },
});
