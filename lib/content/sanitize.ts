import { isEmbedProvider, isValidEmbedId, TRADINGVIEW_INTERVALS } from "./embeds";
import type { CalloutVariant, FigureAlign, JSONContent } from "./types";

/**
 * Server-side normaliser for editor documents. Every document is passed
 * through this before it is stored, so the database only ever contains a
 * known set of node types with validated attributes. The public renderer
 * applies the same allow-list again (defence in depth).
 */

const MAX_DEPTH = 40;
const MAX_TEXT = 100_000;
const MAX_NODES = 50_000;

const TEXT_ALIGN = new Set(["left", "center", "right", "justify"]);
const FIGURE_ALIGN = new Set<FigureAlign>(["center", "wide", "full", "left", "right"]);
const CALLOUT = new Set<CalloutVariant>(["note", "insight", "warning", "trade"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Allowed link protocols. `javascript:`, `data:`, `vbscript:` etc. are rejected. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  if (!href || href.length > 2048) return null;
  // Browsers treat "\" like "/" and ignore tabs/newlines, so "/\evil.com" would leave the site.
  if (/[\\\x00-\x1f\x7f]/.test(href)) return null;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (href.startsWith("#")) return href;
  try {
    const url = new URL(href);
    if (url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

/** Public base of the Vercel Blob store (mirrors lib/storage), or null when not configured. */
function blobBase(): string | null {
  if (process.env.BLOB_PUBLIC_URL) return process.env.BLOB_PUBLIC_URL;
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3];
  return storeId ? `https://${storeId.toLowerCase()}.public.blob.vercel-storage.com` : null;
}

/** Images may only come from our own media route or the configured public storage URL. */
export function safeImageSrc(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const src = value.trim();
  if (src.startsWith("/media/") && !src.includes("..")) return src;
  const bases = [process.env.NEXT_PUBLIC_MEDIA_URL, process.env.S3_PUBLIC_URL, blobBase()]
    .filter((b): b is string => !!b)
    .map((b) => `${b.replace(/\/+$/, "")}/`);
  if (bases.some((base) => src.startsWith(base))) {
    try {
      const url = new URL(src);
      if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
    } catch {
      return null;
    }
  }
  return null;
}

const str = (v: unknown, max = 2000): string => (typeof v === "string" ? v.slice(0, max) : "");
const int = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : null;
};
const mediaId = (v: unknown): string | null => (typeof v === "string" && UUID.test(v) ? v : null);

type Ctx = { nodes: number };

function cleanMarks(marks: JSONContent["marks"]): JSONContent["marks"] {
  if (!Array.isArray(marks)) return undefined;
  const out: NonNullable<JSONContent["marks"]> = [];
  for (const m of marks) {
    if (!m || typeof m.type !== "string") continue;
    switch (m.type) {
      case "bold":
      case "italic":
      case "underline":
      case "strike":
      case "code":
      case "highlight":
      case "superscript":
      case "subscript":
        out.push({ type: m.type });
        break;
      case "link": {
        const href = safeHref(m.attrs?.href);
        if (href) {
          const external = /^https?:/.test(href);
          out.push({ type: "link", attrs: { href, target: external ? "_blank" : null } });
        }
        break;
      }
    }
  }
  return out.length ? out : undefined;
}

function cleanChildren(children: unknown, depth: number, ctx: Ctx, inline: boolean): JSONContent[] | undefined {
  if (!Array.isArray(children)) return undefined;
  const out: JSONContent[] = [];
  for (const child of children) {
    const c = clean(child as JSONContent, depth + 1, ctx, inline);
    if (c) out.push(c);
  }
  return out.length ? out : undefined;
}

function clean(node: JSONContent, depth: number, ctx: Ctx, inline = false): JSONContent | null {
  if (!node || typeof node !== "object" || typeof node.type !== "string") return null;
  if (depth > MAX_DEPTH || ++ctx.nodes > MAX_NODES) return null;
  const a = node.attrs ?? {};

  if (inline) {
    switch (node.type) {
      case "text": {
        const text = str(node.text, MAX_TEXT);
        if (!text) return null;
        const marks = cleanMarks(node.marks);
        return marks ? { type: "text", text, marks } : { type: "text", text };
      }
      case "hardBreak":
        return { type: "hardBreak" };
      case "footnote": {
        const content = str(a.content, 2000).trim();
        return content ? { type: "footnote", attrs: { content } } : null;
      }
      default:
        return null;
    }
  }

  const blocks = () => cleanChildren(node.content, depth, ctx, false);
  const inlines = () => cleanChildren(node.content, depth, ctx, true);
  const align = () => (TEXT_ALIGN.has(a.textAlign as string) ? (a.textAlign as string) : null);

  switch (node.type) {
    case "doc":
      return { type: "doc", content: blocks() ?? [{ type: "paragraph" }] };
    case "paragraph": {
      const content = inlines();
      const textAlign = align();
      return { type: "paragraph", ...(textAlign ? { attrs: { textAlign } } : {}), ...(content ? { content } : {}) };
    }
    case "heading": {
      const content = inlines();
      return {
        type: "heading",
        attrs: { level: int(a.level, 1, 4) ?? 2, textAlign: align() },
        ...(content ? { content } : {}),
      };
    }
    case "bulletList":
    case "blockquote":
    case "listItem":
    case "tableRow": {
      const content = blocks();
      return content ? { type: node.type, content } : null;
    }
    case "orderedList": {
      const content = blocks();
      return content ? { type: "orderedList", attrs: { start: int(a.start, 0, 100000) ?? 1 }, content } : null;
    }
    case "tableHeader":
    case "tableCell": {
      const colwidth = Array.isArray(a.colwidth)
        ? a.colwidth.map((w) => int(w, 20, 2000)).filter((w): w is number => w !== null)
        : null;
      return {
        type: node.type,
        attrs: {
          colspan: int(a.colspan, 1, 20) ?? 1,
          rowspan: int(a.rowspan, 1, 50) ?? 1,
          colwidth: colwidth?.length ? colwidth : null,
        },
        content: blocks() ?? [{ type: "paragraph" }],
      };
    }
    case "table": {
      const content = blocks()?.filter((r) => r.type === "tableRow");
      return content?.length ? { type: "table", content } : null;
    }
    case "horizontalRule":
      return { type: "horizontalRule" };
    case "codeBlock": {
      const language = typeof a.language === "string" && /^[a-z0-9+#-]{1,20}$/i.test(a.language) ? a.language : null;
      const text = (Array.isArray(node.content) ? node.content : [])
        .map((c) => (c && typeof c === "object" && (c as JSONContent).type === "text" ? str((c as JSONContent).text, MAX_TEXT) : ""))
        .join("");
      return { type: "codeBlock", attrs: { language }, ...(text ? { content: [{ type: "text", text }] } : {}) };
    }
    case "figure": {
      const src = safeImageSrc(a.src);
      if (!src) return null;
      return {
        type: "figure",
        attrs: {
          mediaId: mediaId(a.mediaId),
          src,
          alt: str(a.alt, 500),
          caption: str(a.caption, 1000),
          credit: str(a.credit, 300),
          align: FIGURE_ALIGN.has(a.align as FigureAlign) ? a.align : "center",
          width: int(a.width, 1, 20000),
          height: int(a.height, 1, 20000),
        },
      };
    }
    case "gallery": {
      const images = (Array.isArray(a.images) ? a.images : [])
        .slice(0, 24)
        .map((img) => {
          const i = (img ?? {}) as Record<string, unknown>;
          const src = safeImageSrc(i.src);
          return src
            ? {
                mediaId: mediaId(i.mediaId),
                src,
                alt: str(i.alt, 500),
                width: int(i.width, 1, 20000),
                height: int(i.height, 1, 20000),
              }
            : null;
        })
        .filter(Boolean);
      if (!images.length) return null;
      return {
        type: "gallery",
        attrs: { images, caption: str(a.caption, 1000), columns: a.columns === 2 ? 2 : 3 },
      };
    }
    case "embed": {
      const provider = a.provider;
      const embedId = str(a.embedId, 80);
      if (!isEmbedProvider(provider) || !isValidEmbedId(provider, embedId)) return null;
      const interval = (TRADINGVIEW_INTERVALS as readonly string[]).includes(a.interval as string)
        ? (a.interval as string)
        : "D";
      return { type: "embed", attrs: { provider, embedId, interval, caption: str(a.caption, 1000) } };
    }
    case "callout": {
      const content = blocks();
      return content
        ? {
            type: "callout",
            attrs: { variant: CALLOUT.has(a.variant as CalloutVariant) ? a.variant : "note" },
            content,
          }
        : null;
    }
    case "pullQuote": {
      const content = inlines();
      return content ? { type: "pullQuote", attrs: { attribution: str(a.attribution, 300) }, content } : null;
    }
    case "chart": {
      const data = str(a.data, 20_000);
      if (!data.trim()) return null;
      return {
        type: "chart",
        attrs: {
          kind: a.kind === "bar" ? "bar" : "line",
          title: str(a.title, 200),
          data,
          yLabel: str(a.yLabel, 60),
          caption: str(a.caption, 1000),
        },
      };
    }
    default:
      return null;
  }
}

/** Returns a cleaned copy of an editor document. Never throws. */
export function normalizeDoc(input: unknown): JSONContent {
  const ctx: Ctx = { nodes: 0 };
  const doc = input && typeof input === "object" ? (input as JSONContent) : null;
  if (!doc || doc.type !== "doc") return { type: "doc", content: [{ type: "paragraph" }] };
  return clean(doc, 0, ctx) ?? { type: "doc", content: [{ type: "paragraph" }] };
}

/** Collects every media id referenced by figures and galleries. */
export function collectMediaIds(doc: JSONContent | null | undefined): string[] {
  const ids = new Set<string>();
  const walk = (n: JSONContent) => {
    if (n.type === "figure" && typeof n.attrs?.mediaId === "string") ids.add(n.attrs.mediaId);
    if (n.type === "gallery" && Array.isArray(n.attrs?.images)) {
      for (const img of n.attrs.images as { mediaId?: unknown }[]) {
        if (typeof img?.mediaId === "string") ids.add(img.mediaId);
      }
    }
    n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return [...ids];
}
