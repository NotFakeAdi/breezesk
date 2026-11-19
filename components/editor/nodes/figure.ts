import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { FigureAttrs } from "@/lib/content/types";
import { jsonAttributes, str } from "./attrs";
import { FigureView } from "./FigureView";

export const FIGURE_DEFAULTS: FigureAttrs = {
  mediaId: null,
  src: "",
  alt: "",
  caption: "",
  credit: "",
  align: "center",
  width: null,
  height: null,
};

/** Single image with caption/credit. Contract: lib/content/types.ts `FigureAttrs`. */
export const Figure = Node.create({
  name: "figure",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  isolating: true,

  addAttributes() {
    return jsonAttributes(FIGURE_DEFAULTS);
  },

  parseHTML() {
    return [{ tag: 'figure[data-bsk="figure"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as FigureAttrs;
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-bsk": "figure", "data-align": a.align, "data-attrs": JSON.stringify(a) }),
      ["img", { src: str(a.src), alt: str(a.alt) }],
      ["figcaption", [str(a.caption), a.credit ? ` ${a.credit}` : ""].join("")],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FigureView, {
      as: "figure",
      attrs: ({ node }) => ({ "data-align": String(node.attrs.align ?? "center") }),
    });
  },
});
