import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { EmbedAttrs } from "@/lib/content/types";
import { jsonAttributes } from "./attrs";
import { EmbedView } from "./EmbedView";

export const EMBED_DEFAULTS: EmbedAttrs = { provider: "youtube", embedId: "", interval: "D", caption: "" };

/** YouTube / Vimeo / TradingView embed. Contract: lib/content/types.ts `EmbedAttrs`. */
export const Embed = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  isolating: true,

  addAttributes() {
    return jsonAttributes(EMBED_DEFAULTS);
  },

  parseHTML() {
    return [{ tag: 'figure[data-bsk="embed"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as EmbedAttrs;
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-bsk": "embed", "data-align": "wide", "data-attrs": JSON.stringify(a) }),
      ["p", {}, `${a.provider}: ${a.embedId}`],
      ["figcaption", a.caption ?? ""],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmbedView, { as: "figure", className: "bsk-wide", attrs: { "data-align": "wide" } });
  },
});
