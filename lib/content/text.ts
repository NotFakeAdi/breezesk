import type { JSONContent } from "./types";

/** Plain-text extraction, word counts and reading time. Client- and server-safe. */

const BLOCK_SEPARATED = new Set([
  "paragraph",
  "heading",
  "listItem",
  "blockquote",
  "codeBlock",
  "tableCell",
  "tableHeader",
  "callout",
  "pullQuote",
]);

export function extractText(node: JSONContent | null | undefined): string {
  if (!node) return "";
  const out: string[] = [];
  const walk = (n: JSONContent) => {
    if (n.type === "text" && typeof n.text === "string") {
      out.push(n.text);
      return;
    }
    if (n.type === "hardBreak") {
      out.push(" ");
      return;
    }
    if (n.type === "footnote" && typeof n.attrs?.content === "string") {
      out.push(` ${n.attrs.content} `);
      return;
    }
    if (n.type === "figure") {
      const caption = n.attrs?.caption;
      if (typeof caption === "string" && caption) out.push(`\n${caption}\n`);
      return;
    }
    if (n.type === "chart") {
      const title = n.attrs?.title;
      if (typeof title === "string" && title) out.push(`\n${title}\n`);
      return;
    }
    n.content?.forEach(walk);
    if (n.type && BLOCK_SEPARATED.has(n.type)) out.push("\n");
  };
  walk(node);
  return out
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return matches ? matches.length : 0;
}

function countImages(node: JSONContent | null | undefined): number {
  if (!node) return 0;
  let n = 0;
  if (node.type === "figure") n += 1;
  if (node.type === "gallery" && Array.isArray(node.attrs?.images)) n += node.attrs.images.length;
  node.content?.forEach((c) => (n += countImages(c)));
  return n;
}

/** ~230 wpm for reading plus ~10s per image, rounded up, minimum one minute. */
export function readingMinutes(doc: JSONContent | null | undefined, words?: number): number {
  const w = words ?? countWords(extractText(doc));
  const seconds = (w / 230) * 60 + countImages(doc) * 10;
  return Math.max(1, Math.ceil(seconds / 60));
}

export function summarise(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[,;:.\s]+$/, "")}…`;
}

export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };
