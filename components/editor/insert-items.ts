import type { Editor } from "@tiptap/core";
import { requestEditorUi } from "./bridge";
import type { IconName } from "./icons";

/**
 * Everything that can be inserted from the slash menu or the toolbar's
 * Insert menu. `run` acts on the current selection (the slash command
 * deletes its "/query" text first).
 */
export type InsertItem = {
  id: string;
  label: string;
  hint: string;
  group: "Text" | "Media" | "Blocks";
  keywords: string;
  icon: IconName;
  run: (editor: Editor) => void;
};

export const INSERT_ITEMS: InsertItem[] = [
  {
    id: "h1",
    label: "Heading 1",
    hint: "Major section",
    group: "Text",
    keywords: "h1 title section heading",
    icon: "heading",
    run: (e) => e.chain().focus().setHeading({ level: 1 }).run(),
  },
  {
    id: "h2",
    label: "Heading 2",
    hint: "Section",
    group: "Text",
    keywords: "h2 subtitle heading",
    icon: "heading",
    run: (e) => e.chain().focus().setHeading({ level: 2 }).run(),
  },
  {
    id: "h3",
    label: "Heading 3",
    hint: "Sub-section",
    group: "Text",
    keywords: "h3 subheading heading",
    icon: "heading",
    run: (e) => e.chain().focus().setHeading({ level: 3 }).run(),
  },
  {
    id: "bullets",
    label: "Bulleted list",
    hint: "Unordered list",
    group: "Text",
    keywords: "ul bullet list unordered",
    icon: "bulletList",
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    id: "numbers",
    label: "Numbered list",
    hint: "Ordered list",
    group: "Text",
    keywords: "ol numbered ordered list",
    icon: "orderedList",
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    id: "quote",
    label: "Quote",
    hint: "Block quotation",
    group: "Text",
    keywords: "blockquote quote citation",
    icon: "quote",
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    id: "pullQuote",
    label: "Pull quote",
    hint: "Large display quote",
    group: "Blocks",
    keywords: "pull quote pullquote highlight display",
    icon: "pullQuote",
    run: (e) => {
      if (!e.chain().focus().setNode("pullQuote").run()) {
        e.chain().focus().insertContent({ type: "pullQuote", attrs: { attribution: "" } }).run();
      }
    },
  },
  {
    id: "callout",
    label: "Callout",
    hint: "Note, insight, caution or trade idea",
    group: "Blocks",
    keywords: "callout aside note insight warning caution trade box",
    icon: "callout",
    run: (e) => {
      if (!e.chain().focus().wrapIn("callout", { variant: "note" }).run()) {
        e.chain()
          .focus()
          .insertContent({ type: "callout", attrs: { variant: "note" }, content: [{ type: "paragraph" }] })
          .run();
      }
    },
  },
  {
    id: "divider",
    label: "Divider",
    hint: "Section break",
    group: "Blocks",
    keywords: "hr divider rule separator break",
    icon: "divider",
    run: (e) => e.chain().focus().setHorizontalRule().run(),
  },
  {
    id: "code",
    label: "Code block",
    hint: "Monospaced code",
    group: "Blocks",
    keywords: "code pre snippet programming",
    icon: "codeBlock",
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: "table",
    label: "Table",
    hint: "3 × 3 with header row",
    group: "Blocks",
    keywords: "table grid rows columns data",
    icon: "table",
    run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: "image",
    label: "Image",
    hint: "Upload or choose from library",
    group: "Media",
    keywords: "image photo picture figure upload",
    icon: "image",
    run: (e) => requestEditorUi(e, { kind: "image" }),
  },
  {
    id: "gallery",
    label: "Gallery",
    hint: "Grid of images",
    group: "Media",
    keywords: "gallery images photos grid",
    icon: "gallery",
    run: (e) => requestEditorUi(e, { kind: "gallery" }),
  },
  {
    id: "embed",
    label: "Video or chart embed",
    hint: "YouTube, Vimeo, TradingView",
    group: "Media",
    keywords: "embed video youtube vimeo tradingview chart symbol ticker",
    icon: "embed",
    run: (e) => requestEditorUi(e, { kind: "embed" }),
  },
  {
    id: "chart",
    label: "Data chart",
    hint: "Line or bar chart from CSV",
    group: "Media",
    keywords: "chart graph data csv line bar plot",
    icon: "chart",
    run: (e) => requestEditorUi(e, { kind: "chart" }),
  },
  {
    id: "footnote",
    label: "Footnote",
    hint: "Numbered note",
    group: "Text",
    keywords: "footnote note reference citation source",
    icon: "footnote",
    run: (e) => requestEditorUi(e, { kind: "footnote" }),
  },
];

export function filterInsertItems(query: string): InsertItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return INSERT_ITEMS;
  const scored = INSERT_ITEMS.map((item) => {
    const label = item.label.toLowerCase();
    const score = label.startsWith(q) ? 0 : label.includes(q) ? 1 : item.keywords.includes(q) ? 2 : -1;
    return { item, score };
  }).filter((x) => x.score >= 0);
  return scored.sort((a, b) => a.score - b.score).map((x) => x.item);
}
