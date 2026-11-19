import type { Extensions } from "@tiptap/core";
import { Highlight } from "@tiptap/extension-highlight";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { Placeholder } from "@tiptap/extensions";
import { StarterKit } from "@tiptap/starter-kit";
import { safeHref } from "@/lib/content/sanitize";
import { BlockMove } from "./extensions/block-move";
import { ImageUpload } from "./extensions/image-upload";
import { EditorShortcuts } from "./extensions/shortcuts";
import { SlashCommand } from "./extensions/slash-command";
import { Callout } from "./nodes/callout";
import { Chart } from "./nodes/chart";
import { Embed } from "./nodes/embed";
import { Figure } from "./nodes/figure";
import { Footnote } from "./nodes/footnote";
import { Gallery } from "./nodes/gallery";
import { BskHeading } from "./nodes/heading";
import { PullQuote } from "./nodes/pull-quote";

/**
 * The one extension list shared by the article editor, the standalone
 * ContentEditor and read-only revision previews. Node names, attributes and
 * content expressions match lib/content/types.ts + sanitize.ts exactly — the
 * server strips anything else on save.
 */
export function createExtensions(options: { placeholder?: string; editable?: boolean } = {}): Extensions {
  const editable = options.editable !== false;
  const base: Extensions = [
    StarterKit.configure({
      heading: false,
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: "https",
        HTMLAttributes: { target: null, rel: null },
        isAllowedUri: (url) => !!safeHref(url),
      },
      dropcursor: { color: "var(--accent)", width: 2 },
    }),
    BskHeading,
    Highlight.configure({ multicolor: false }),
    Superscript,
    Subscript,
    TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right", "justify"] }),
    TableKit.configure({ table: { resizable: false } }),
    Figure,
    Gallery,
    Embed,
    Callout,
    PullQuote,
    Chart,
    Footnote,
    BlockMove,
  ];
  if (!editable) return base;

  return [
    ...base,
    EditorShortcuts,
    SlashCommand,
    ImageUpload,
    Placeholder.configure({
      includeChildren: true,
      placeholder: ({ node, editor }) => {
        if (node.type.name === "heading") return `Heading ${node.attrs.level ?? ""}`.trim();
        if (node.type.name === "pullQuote") return "Pull quote";
        if (node.type.name === "codeBlock") return "Code";
        if (node.type.name !== "paragraph") return "";
        return editor.isEmpty ? (options.placeholder ?? "Start writing…") : "Type / to insert a block";
      },
    }),
  ];
}
