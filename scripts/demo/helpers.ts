/**
 * Small builders for editor documents (Tiptap/ProseMirror JSON), used by the
 * sample articles. Only node and mark types accepted by `normalizeDoc` in
 * lib/content/sanitize.ts are produced here.
 */
import type { ArticleLayout } from "../../db/schema";
import type { CalloutVariant, FigureAlign, JSONContent } from "../../lib/content/types";
import type { ImageKey } from "./images";

type Inline = JSONContent | string;

export const t = (text: string, marks?: string[]): JSONContent =>
  marks ? { type: "text", text, marks: marks.map((m) => ({ type: m })) } : { type: "text", text };
export const b = (text: string) => t(text, ["bold"]);
export const em = (text: string) => t(text, ["italic"]);
export const code = (text: string) => t(text, ["code"]);
export const a = (text: string, href: string): JSONContent => ({ type: "text", text, marks: [{ type: "link", attrs: { href } }] });
export const fn = (content: string): JSONContent => ({ type: "footnote", attrs: { content } });

const inline = (c: Inline): JSONContent => (typeof c === "string" ? t(c) : c);
const item = (i: Inline | Inline[]): JSONContent => ({ type: "listItem", content: [Array.isArray(i) ? p(...i) : p(i)] });

export const p = (...content: Inline[]): JSONContent => ({ type: "paragraph", content: content.map(inline) });
export const h = (level: 2 | 3, text: string): JSONContent => ({ type: "heading", attrs: { level }, content: [t(text)] });
export const ul = (...items: (Inline | Inline[])[]): JSONContent => ({ type: "bulletList", content: items.map(item) });
export const ol = (...items: (Inline | Inline[])[]): JSONContent => ({ type: "orderedList", attrs: { start: 1 }, content: items.map(item) });
export const quote = (...content: Inline[]): JSONContent => ({ type: "blockquote", content: [p(...content)] });
export const pull = (text: string, attribution = ""): JSONContent => ({ type: "pullQuote", attrs: { attribution }, content: [t(text)] });
export const callout = (variant: CalloutVariant, ...content: JSONContent[]): JSONContent => ({ type: "callout", attrs: { variant }, content });
export const hr = (): JSONContent => ({ type: "horizontalRule" });

const cell = (type: "tableHeader" | "tableCell", text: string): JSONContent => ({
  type,
  attrs: { colspan: 1, rowspan: 1, colwidth: null },
  content: [p(text)],
});
export const table = (head: string[], ...rows: string[][]): JSONContent => ({
  type: "table",
  content: [
    { type: "tableRow", content: head.map((x) => cell("tableHeader", x)) },
    ...rows.map((r) => ({ type: "tableRow", content: r.map((x) => cell("tableCell", x)) })),
  ],
});

export const chart = (attrs: { kind: "line" | "bar"; title: string; data: string; yLabel?: string; caption?: string }): JSONContent => ({
  type: "chart",
  attrs: { yLabel: "", caption: "", ...attrs },
});

/** Shown at the top of every sample article. */
export const sampleNotice = callout(
  "note",
  p(
    b("Sample article. "),
    "Added so you can see how the magazine looks. Delete it from the admin panel (Articles), or remove all samples at once with ",
    code("npm run db:seed -- --remove-demo"),
    ".",
  ),
);

/** Figure and gallery builders, bound by the seed script to the generated images. */
export type DemoKit = {
  fig: (key: ImageKey, caption: string, align?: FigureAlign) => JSONContent;
  gallery: (keys: ImageKey[], caption: string, columns?: 2 | 3) => JSONContent;
};

export type DemoCategory = "markets" | "philosophy" | "discoveries" | "research" | "perspectives" | "journal";

export type DemoArticle = {
  title: string;
  /** One sentence, first person. */
  excerpt: string;
  category: DemoCategory;
  cover: ImageKey;
  layout: ArticleLayout;
  featured?: boolean;
  daysAgo: number;
  /** Lower-case tag names (the "sample" tag is added by the seed script). */
  tags: string[];
  /** Body without the sample notice, which the seed script prepends. */
  body: (kit: DemoKit) => JSONContent[];
};
