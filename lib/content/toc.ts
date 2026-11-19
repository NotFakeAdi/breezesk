import { slugify } from "../slug";
import type { JSONContent } from "./types";

export type TocItem = { id: string; text: string; level: number };

function inlineText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(inlineText).join("");
}

/**
 * Assigns stable, unique anchor ids to headings in document order. The
 * renderer and the table of contents both use this, so links always match.
 */
export function headingIds(doc: JSONContent | null | undefined): { items: TocItem[]; ids: Map<JSONContent, string> } {
  const items: TocItem[] = [];
  const ids = new Map<JSONContent, string>();
  const used = new Map<string, number>();
  const walk = (n: JSONContent) => {
    if (n.type === "heading") {
      const text = inlineText(n).trim();
      const base = slugify(text, 60) || "section";
      const seen = used.get(base) ?? 0;
      used.set(base, seen + 1);
      const id = seen ? `${base}-${seen + 1}` : base;
      ids.set(n, id);
      const level = Number(n.attrs?.level) || 2;
      if (text && level <= 3) items.push({ id, text, level });
      return;
    }
    // Headings only appear at the top level or inside callouts.
    if (n.type === "doc" || n.type === "callout") n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return { items, ids };
}
