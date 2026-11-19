import { describe, expect, it } from "vitest";
import { parseChartCsv } from "@/lib/content/chart";
import { embedFrameSrc, parseEmbedInput } from "@/lib/content/embeds";
import { collectMediaIds, normalizeDoc, safeHref, safeImageSrc } from "@/lib/content/sanitize";
import { countWords, extractText, readingMinutes, summarise } from "@/lib/content/text";
import { headingIds } from "@/lib/content/toc";
import type { JSONContent } from "@/lib/content/types";
import { isValidSlug, slugify } from "@/lib/slug";

const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const p = (text: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "paragraph", content: [{ type: "text", text, marks }] });

describe("safeHref", () => {
  it("allows http(s), mailto, relative paths and anchors", () => {
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("mailto:hi@example.com")).toBe("mailto:hi@example.com");
    expect(safeHref("/articles/x")).toBe("/articles/x");
    expect(safeHref("#section")).toBe("#section");
  });
  it("rejects script and data URLs, protocol-relative URLs and junk", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref(" JaVaScRiPt:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeHref("vbscript:msgbox")).toBeNull();
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref(42)).toBeNull();
    expect(safeHref(String.raw`/\evil.example`)).toBeNull();
    expect(safeHref("/\t/evil.example")).toBeNull();
    expect(safeHref("https://ok.example/\npath")).toBeNull();
  });
});

describe("safeImageSrc", () => {
  it("only accepts our media route", () => {
    expect(safeImageSrc("/media/2026/11/abc.jpg")).toBe("/media/2026/11/abc.jpg");
    expect(safeImageSrc("/media/../etc/passwd")).toBeNull();
    expect(safeImageSrc("https://tracker.example/pixel.gif")).toBeNull();
    expect(safeImageSrc("javascript:alert(1)")).toBeNull();
  });
});

describe("normalizeDoc", () => {
  it("drops unknown node types and marks", () => {
    const out = normalizeDoc(
      doc(
        { type: "script", content: [{ type: "text", text: "alert(1)" }] } as JSONContent,
        { type: "iframe", attrs: { src: "https://evil.example" } } as JSONContent,
        p("hello", [{ type: "bold" }, { type: "onclick" }, { type: "link", attrs: { href: "javascript:alert(1)" } }]),
      ),
    );
    expect(out.content).toHaveLength(1);
    expect(out.content?.[0].content?.[0].marks).toEqual([{ type: "bold" }]);
  });

  it("keeps safe links and marks external links", () => {
    const out = normalizeDoc(doc(p("x", [{ type: "link", attrs: { href: "https://a.example", onclick: "x" } }])));
    expect(out.content?.[0].content?.[0].marks).toEqual([{ type: "link", attrs: { href: "https://a.example/", target: "_blank" } }]);
  });

  it("validates figure sources, alignment and embed ids", () => {
    const out = normalizeDoc(
      doc(
        { type: "figure", attrs: { src: "https://evil.example/x.jpg", alt: "x" } },
        { type: "figure", attrs: { src: "/media/2026/11/a.jpg", alt: "ok", align: "sideways", mediaId: "not-a-uuid" } },
        { type: "embed", attrs: { provider: "youtube", embedId: "dQw4w9WgXcQ\"><script>" } },
        { type: "embed", attrs: { provider: "youtube", embedId: "dQw4w9WgXcQ" } },
        { type: "embed", attrs: { provider: "evilvideo", embedId: "1" } },
      ),
    );
    expect(out.content).toHaveLength(2);
    expect(out.content?.[0].attrs).toMatchObject({ src: "/media/2026/11/a.jpg", align: "center", mediaId: null });
    expect(out.content?.[1].attrs).toMatchObject({ provider: "youtube", embedId: "dQw4w9WgXcQ" });
  });

  it("clamps heading levels and returns a valid empty document for garbage", () => {
    const out = normalizeDoc(doc({ type: "heading", attrs: { level: 9 }, content: [{ type: "text", text: "T" }] }));
    expect(out.content?.[0].attrs?.level).toBe(4);
    expect(normalizeDoc("nope")).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(normalizeDoc(null)).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });

  it("guards against pathological nesting", () => {
    let node: JSONContent = p("deep");
    for (let i = 0; i < 200; i++) node = { type: "blockquote", content: [node] };
    expect(() => normalizeDoc(doc(node))).not.toThrow();
  });

  it("collects media ids from figures and galleries", () => {
    const id = "6f1c1a8e-8b8a-4a3b-9c51-2f0f2b1f9a11";
    const id2 = "7f1c1a8e-8b8a-4a3b-9c51-2f0f2b1f9a12";
    const d = normalizeDoc(
      doc(
        { type: "figure", attrs: { src: "/media/2026/11/a.jpg", mediaId: id } },
        { type: "gallery", attrs: { images: [{ src: "/media/2026/11/b.jpg", mediaId: id2 }] } },
      ),
    );
    expect(collectMediaIds(d).sort()).toEqual([id, id2].sort());
  });
});

describe("text utilities", () => {
  it("extracts text, counts words and estimates reading time", () => {
    const d = doc(p("One two three."), { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Four" }] });
    expect(extractText(d)).toBe("One two three.\nFour");
    expect(countWords("It’s a well-known fact — 42 times.")).toBe(6);
    const long = doc(p(Array.from({ length: 1150 }, () => "word").join(" ")));
    expect(readingMinutes(long)).toBe(5);
    expect(readingMinutes(doc())).toBe(1);
  });
  it("summarises on a word boundary", () => {
    expect(summarise("a ".repeat(200), 20).endsWith("…")).toBe(true);
    expect(summarise("short")).toBe("short");
  });
});

describe("table of contents", () => {
  it("creates unique, stable heading ids", () => {
    const h = (text: string, level = 2): JSONContent => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
    const { items } = headingIds(doc(h("Risk"), h("Risk"), h("Deep detail", 4), h("Why it matters", 3)));
    expect(items.map((i) => i.id)).toEqual(["risk", "risk-2", "why-it-matters"]);
  });
});

describe("slugs", () => {
  it("slugifies titles", () => {
    expect(slugify("Markets & Technical Analysis")).toBe("markets-and-technical-analysis");
    expect(slugify("  Café — Über Straße  ")).toBe("cafe-uber-strasse");
    expect(slugify("It’s 2026!")).toBe("its-2026");
    expect(isValidSlug("good-slug-1")).toBe(true);
    expect(isValidSlug("Bad Slug")).toBe(false);
  });
});

describe("embeds", () => {
  it("parses provider URLs", () => {
    expect(parseEmbedInput("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({ provider: "youtube", embedId: "dQw4w9WgXcQ" });
    expect(parseEmbedInput("https://youtu.be/dQw4w9WgXcQ?t=3")).toEqual({ provider: "youtube", embedId: "dQw4w9WgXcQ" });
    expect(parseEmbedInput("https://vimeo.com/76979871")).toEqual({ provider: "vimeo", embedId: "76979871" });
    expect(parseEmbedInput("binance:btcusdt")).toEqual({ provider: "tradingview", embedId: "BINANCE:BTCUSDT" });
    expect(parseEmbedInput("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
  it("builds privacy-friendly frame URLs only for valid ids", () => {
    expect(embedFrameSrc("youtube", "dQw4w9WgXcQ")).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedFrameSrc("youtube", "bad id")).toBeNull();
    expect(embedFrameSrc("tradingview", "BINANCE:BTCUSDT", "nope")).toContain("interval=D");
  });
});

describe("chart CSV", () => {
  it("parses labels and numeric series", () => {
    const data = parseChartCsv('Week,Close,"Avg, 20"\nW1,"61,200",58800\nW2,63950,\n');
    expect(data?.labels).toEqual(["W1", "W2"]);
    expect(data?.series[0]).toEqual({ name: "Close", values: [61200, 63950] });
    expect(data?.series[1].values).toEqual([58800, null]);
    expect(parseChartCsv("only header")).toBeNull();
  });
});
