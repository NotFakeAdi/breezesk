import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { ChartAttrs } from "@/lib/content/types";
import { jsonAttributes } from "./attrs";
import { ChartView } from "./ChartView";

export const CHART_DEFAULTS: ChartAttrs = { kind: "line", title: "", data: "", yLabel: "", caption: "" };

/** CSV-backed data chart. Contract: lib/content/types.ts `ChartAttrs`. */
export const Chart = Node.create({
  name: "chart",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  isolating: true,

  addAttributes() {
    return jsonAttributes(CHART_DEFAULTS);
  },

  parseHTML() {
    return [{ tag: 'figure[data-bsk="chart"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as ChartAttrs;
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-bsk": "chart", "data-align": "wide", "data-attrs": JSON.stringify(a) }),
      ["p", {}, a.title ?? ""],
      ["pre", {}, a.data ?? ""],
      ["figcaption", a.caption ?? ""],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChartView, { as: "figure", className: "bsk-wide", attrs: { "data-align": "wide" } });
  },
});
