/**
 * Structured article content. This is the ProseMirror/Tiptap JSON document
 * shape. It is stored in Postgres as `jsonb` and rendered on the public site
 * by `components/content/RichContent.tsx`, which only understands the node and
 * mark types listed below — anything else is dropped, never rendered as HTML.
 */
export type JSONContent = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: JSONContent[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
};

/** Block-level node names the editor can produce and the renderer understands. */
export const BLOCK_NODES = [
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "horizontalRule",
  "codeBlock",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "figure",
  "gallery",
  "embed",
  "callout",
  "pullQuote",
  "chart",
] as const;

export const INLINE_NODES = ["text", "hardBreak", "footnote"] as const;

export const MARKS = [
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "link",
  "highlight",
  "superscript",
  "subscript",
] as const;

export type FigureAlign = "center" | "wide" | "full" | "left" | "right";

export type FigureAttrs = {
  mediaId: string | null;
  src: string;
  alt: string;
  caption: string;
  credit: string;
  align: FigureAlign;
  width: number | null;
  height: number | null;
};

export type GalleryImage = {
  mediaId: string | null;
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
};

export type GalleryAttrs = {
  images: GalleryImage[];
  caption: string;
  columns: 2 | 3;
};

export type EmbedProvider = "youtube" | "vimeo" | "tradingview";

export type EmbedAttrs = {
  provider: EmbedProvider;
  /** Provider-specific identifier: YouTube/Vimeo video id, TradingView symbol (e.g. `BINANCE:BTCUSDT`). */
  embedId: string;
  /** TradingView interval (e.g. `D`, `240`). Ignored for video providers. */
  interval: string;
  caption: string;
};

export type CalloutVariant = "note" | "insight" | "warning" | "trade";

export type ChartAttrs = {
  kind: "line" | "bar";
  title: string;
  /** CSV text: first row is a header. First column = labels, following columns = numeric series. */
  data: string;
  yLabel: string;
  caption: string;
};
