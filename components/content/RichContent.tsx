import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { isEmbedProvider, isValidEmbedId } from "@/lib/content/embeds";
import { safeHref, safeImageSrc } from "@/lib/content/sanitize";
import { headingIds } from "@/lib/content/toc";
import type { CalloutVariant, JSONContent } from "@/lib/content/types";
import type { MediaItem } from "@/lib/media/service";
import { DataChart } from "./DataChart";
import { LiteEmbed } from "./LiteEmbed";

/**
 * Renders stored Tiptap JSON as React elements. This is an allow-list
 * renderer: only known node and mark types are rendered, every URL is
 * re-validated, and no string is ever injected as HTML. Unknown content is
 * silently dropped.
 */

type Ctx = {
  media: Record<string, MediaItem>;
  ids: Map<JSONContent, string>;
  /** Subtracted from a heading's level when choosing its tag, so the article's top level is always an <h2>. */
  headingShift: number;
  footnotes: string[];
};

const CALLOUT_LABEL: Record<CalloutVariant, string> = {
  note: "Note",
  insight: "Insight",
  warning: "Caution",
  trade: "Trade idea",
};

function alignStyle(attrs: Record<string, unknown> | undefined): CSSProperties | undefined {
  const v = attrs?.textAlign;
  return v === "center" || v === "right" || v === "justify" ? { textAlign: v } : undefined;
}

function renderText(node: JSONContent, key: number): ReactNode {
  let out: ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case "bold":
        out = <strong>{out}</strong>;
        break;
      case "italic":
        out = <em>{out}</em>;
        break;
      case "underline":
        out = <u>{out}</u>;
        break;
      case "strike":
        out = <s>{out}</s>;
        break;
      case "code":
        out = <code>{out}</code>;
        break;
      case "highlight":
        out = <mark>{out}</mark>;
        break;
      case "superscript":
        out = <sup>{out}</sup>;
        break;
      case "subscript":
        out = <sub>{out}</sub>;
        break;
      case "link": {
        const href = safeHref(mark.attrs?.href);
        if (href) {
          const external = /^https?:/.test(href);
          out = (
            <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>
              {out}
            </a>
          );
        }
        break;
      }
    }
  }
  return <span key={key}>{out}</span>;
}

function inline(nodes: JSONContent[] | undefined, ctx: Ctx): ReactNode[] {
  return (nodes ?? []).map((n, i) => {
    if (n.type === "text") return renderText(n, i);
    if (n.type === "hardBreak") return <br key={i} />;
    if (n.type === "footnote" && typeof n.attrs?.content === "string") {
      ctx.footnotes.push(n.attrs.content);
      const num = ctx.footnotes.length;
      return (
        <sup key={i} className="fn" id={`fnref-${num}`}>
          <a href={`#fn-${num}`} aria-describedby="footnotes-label">
            [{num}]
          </a>
        </sup>
      );
    }
    return null;
  });
}

function figureImage(attrs: Record<string, unknown>, ctx: Ctx, sizes: string) {
  const media = typeof attrs.mediaId === "string" ? ctx.media[attrs.mediaId] : undefined;
  const src = media?.url ?? safeImageSrc(attrs.src);
  if (!src) return null;
  const width = media?.width ?? (typeof attrs.width === "number" ? attrs.width : 1600);
  const height = media?.height ?? (typeof attrs.height === "number" ? attrs.height : 1000);
  const alt = (typeof attrs.alt === "string" && attrs.alt) || media?.alt || "";
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      quality={85}
      placeholder={media?.blurDataUrl ? "blur" : "empty"}
      blurDataURL={media?.blurDataUrl ?? undefined}
      className="h-auto w-full"
    />
  );
}

function block(node: JSONContent, i: number, ctx: Ctx): ReactNode {
  const attrs = node.attrs ?? {};
  switch (node.type) {
    case "paragraph": {
      const children = inline(node.content, ctx);
      if (!children.length) return null;
      return (
        <p key={i} style={alignStyle(attrs)}>
          {children}
        </p>
      );
    }
    case "heading": {
      const level = Math.min(4, Math.max(1, Number(attrs.level) || 2));
      // data-level keeps the look the author chose; the tag follows the outline (no skipped levels).
      const Tag = (["h2", "h3", "h4", "h5"] as const)[Math.max(0, level - 1 - ctx.headingShift)];
      return (
        <Tag key={i} id={ctx.ids.get(node)} data-level={level} style={alignStyle(attrs)}>
          {inline(node.content, ctx)}
        </Tag>
      );
    }
    case "bulletList":
      return <ul key={i}>{blocks(node.content, ctx)}</ul>;
    case "orderedList": {
      const start = Number(attrs.start) || 1;
      return (
        <ol key={i} start={start !== 1 ? start : undefined}>
          {blocks(node.content, ctx)}
        </ol>
      );
    }
    case "listItem":
      return <li key={i}>{blocks(node.content, ctx)}</li>;
    case "blockquote":
      return <blockquote key={i}>{blocks(node.content, ctx)}</blockquote>;
    case "horizontalRule":
      return <hr key={i} />;
    case "codeBlock": {
      const text = (node.content ?? []).map((c) => c.text ?? "").join("");
      const lang = typeof attrs.language === "string" ? attrs.language : undefined;
      return (
        <pre key={i} data-language={lang}>
          <code>{text}</code>
        </pre>
      );
    }
    case "table":
      return (
        <div key={i} className="table-wrap">
          <table>
            <tbody>{blocks(node.content, ctx)}</tbody>
          </table>
        </div>
      );
    case "tableRow":
      return <tr key={i}>{blocks(node.content, ctx)}</tr>;
    case "tableHeader":
    case "tableCell": {
      const Cell = node.type === "tableHeader" ? "th" : "td";
      const colSpan = Number(attrs.colspan) > 1 ? Number(attrs.colspan) : undefined;
      const rowSpan = Number(attrs.rowspan) > 1 ? Number(attrs.rowspan) : undefined;
      return (
        <Cell key={i} colSpan={colSpan} rowSpan={rowSpan} scope={node.type === "tableHeader" ? "col" : undefined}>
          {blocks(node.content, ctx)}
        </Cell>
      );
    }
    case "figure": {
      const align = typeof attrs.align === "string" ? attrs.align : "center";
      const sizes =
        align === "full" ? "100vw" : align === "wide" ? "(min-width: 1024px) 64rem, 100vw" : align === "left" || align === "right" ? "(min-width: 1024px) 22rem, 100vw" : "(min-width: 768px) 40rem, 100vw";
      const img = figureImage(attrs, ctx, sizes);
      if (!img) return null;
      const caption = typeof attrs.caption === "string" ? attrs.caption : "";
      const credit = typeof attrs.credit === "string" ? attrs.credit : "";
      return (
        <figure key={i} data-align={align}>
          {img}
          {caption || credit ? (
            <figcaption>
              {caption}
              {credit ? <span className="credit">{credit}</span> : null}
            </figcaption>
          ) : null}
        </figure>
      );
    }
    case "gallery": {
      const images = Array.isArray(attrs.images) ? (attrs.images as Record<string, unknown>[]) : [];
      const cols = attrs.columns === 2 ? 2 : 3;
      const caption = typeof attrs.caption === "string" ? attrs.caption : "";
      return (
        <figure key={i} data-align="wide" className="bsk-wide">
          <div className={cols === 2 ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "grid grid-cols-2 gap-2 md:grid-cols-3"}>
            {images.map((img, j) => (
              <div key={j} className="overflow-hidden bg-paper-2 [&_img]:aspect-[4/3] [&_img]:object-cover">
                {figureImage(img, ctx, cols === 2 ? "(min-width: 640px) 32rem, 100vw" : "(min-width: 768px) 21rem, 50vw")}
              </div>
            ))}
          </div>
          {caption ? <figcaption>{caption}</figcaption> : null}
        </figure>
      );
    }
    case "embed": {
      const provider = attrs.provider;
      const id = typeof attrs.embedId === "string" ? attrs.embedId : "";
      if (!isEmbedProvider(provider) || !isValidEmbedId(provider, id)) return null;
      const caption = typeof attrs.caption === "string" ? attrs.caption : "";
      return (
        <figure key={i} data-align="wide" className="bsk-wide">
          <LiteEmbed provider={provider} embedId={id} interval={typeof attrs.interval === "string" ? attrs.interval : "D"} title={caption} />
          {caption ? <figcaption>{caption}</figcaption> : null}
        </figure>
      );
    }
    case "callout": {
      const variant = (["note", "insight", "warning", "trade"].includes(attrs.variant as string) ? attrs.variant : "note") as CalloutVariant;
      return (
        <aside key={i} className="callout" data-variant={variant} aria-label={CALLOUT_LABEL[variant]}>
          <p className="label not-italic text-ink" style={{ fontFamily: "var(--font-sans)" }}>
            {CALLOUT_LABEL[variant]}
          </p>
          {blocks(node.content, ctx)}
        </aside>
      );
    }
    case "pullQuote": {
      const attribution = typeof attrs.attribution === "string" ? attrs.attribution : "";
      return (
        <figure key={i} className="pull-quote">
          <blockquote style={{ border: 0, padding: 0, fontStyle: "normal" }}>
            <p>{inline(node.content, ctx)}</p>
          </blockquote>
          {attribution ? <cite className="label text-muted">— {attribution}</cite> : null}
        </figure>
      );
    }
    case "chart":
      return (
        <figure key={i} data-align="wide" className="bsk-wide">
          <DataChart
            kind={attrs.kind === "bar" ? "bar" : "line"}
            title={typeof attrs.title === "string" ? attrs.title : ""}
            csv={typeof attrs.data === "string" ? attrs.data : ""}
            yLabel={typeof attrs.yLabel === "string" ? attrs.yLabel : ""}
          />
          {typeof attrs.caption === "string" && attrs.caption ? <figcaption>{attrs.caption}</figcaption> : null}
        </figure>
      );
    default:
      return null;
  }
}

function blocks(nodes: JSONContent[] | undefined, ctx: Ctx): ReactNode[] {
  return (nodes ?? []).map((n, i) => block(n, i, ctx));
}

/** The highest (smallest-numbered) heading level in the article, or 1 when it has none. */
function topHeadingLevel(doc: JSONContent): number {
  let top = 5;
  const walk = (n: JSONContent) => {
    if (n.type === "heading") top = Math.min(top, Math.min(4, Math.max(1, Number(n.attrs?.level) || 2)));
    n.content?.forEach(walk);
  };
  walk(doc);
  return top === 5 ? 1 : top;
}

export function RichContent({
  doc,
  media = {},
  dropCap = false,
  className = "",
}: {
  doc: JSONContent | null | undefined;
  media?: Record<string, MediaItem>;
  dropCap?: boolean;
  className?: string;
}) {
  if (!doc || doc.type !== "doc") return null;
  const { ids } = headingIds(doc);
  const ctx: Ctx = { media, ids, headingShift: topHeadingLevel(doc) - 1, footnotes: [] };
  const body = blocks(doc.content, ctx);
  return (
    <div className={`prose-bsk clearfix ${className}`} data-dropcap={dropCap ? "true" : undefined}>
      {body}
      {ctx.footnotes.length ? (
        <section className="footnotes" aria-labelledby="footnotes-label">
          <h2 id="footnotes-label" className="label mb-3 text-ink">
            Notes
          </h2>
          <ol>
            {ctx.footnotes.map((text, i) => (
              <li key={i} id={`fn-${i + 1}`}>
                {text}{" "}
                <a href={`#fnref-${i + 1}`} aria-label={`Back to reference ${i + 1}`} className="no-underline">
                  ↩
                </a>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
