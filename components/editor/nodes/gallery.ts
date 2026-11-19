import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { GalleryAttrs } from "@/lib/content/types";
import { jsonAttributes, str } from "./attrs";
import { GalleryView } from "./GalleryView";

export const GALLERY_DEFAULTS: GalleryAttrs = { images: [], caption: "", columns: 3 };

/** Grid of images. Contract: lib/content/types.ts `GalleryAttrs`. */
export const Gallery = Node.create({
  name: "gallery",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  isolating: true,

  addAttributes() {
    return jsonAttributes(GALLERY_DEFAULTS);
  },

  parseHTML() {
    return [{ tag: 'figure[data-bsk="gallery"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as GalleryAttrs;
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-bsk": "gallery", "data-align": "wide", "data-attrs": JSON.stringify(a) }),
      ["div", {}, ...(a.images ?? []).map((img) => ["img", { src: str(img.src), alt: str(img.alt) }])],
      ["figcaption", str(a.caption)],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(GalleryView, { as: "figure", className: "bsk-wide", attrs: { "data-align": "wide" } });
  },
});
