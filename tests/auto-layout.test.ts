import { describe, expect, it } from "vitest";
import { analyse, arrange, blockText, cleanDoc, EMPTY_PLAN, isEmptyDoc, textToDoc, type LayoutPlan } from "@/lib/content/auto-layout";
import type { FigureAttrs, JSONContent } from "@/lib/content/types";

const t = (text: string): JSONContent => ({ type: "text", text });
const br: JSONContent = { type: "hardBreak" };
const p = (...parts: (string | JSONContent)[]): JSONContent => ({ type: "paragraph", content: parts.map((x) => (typeof x === "string" ? t(x) : x)) });
const fig = (id: string, width = 2400, height = 1600, extra: Partial<FigureAttrs> = {}): JSONContent => ({
  type: "figure",
  attrs: { mediaId: id, src: `/media/${id}.jpg`, alt: "", caption: "", credit: "", align: "center", width, height, ...extra },
});
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const plan = (patch: Partial<LayoutPlan>): LayoutPlan => ({ ...EMPTY_PLAN, ...patch });
const types = (d: JSONContent) => (d.content ?? []).map((n) => n.type);
/** Every word of the author's text, in order — the thing that must never change. */
const words = (d: JSONContent) =>
  (d.content ?? [])
    .filter((n) => n.type !== "pullQuote" && n.type !== "heading")
    .map(blockText)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);

const sentence = (n: number) => `This is sentence number ${n} and it carries a little weight of its own.`;
const longText = (paragraphs: number) => Array.from({ length: paragraphs }, (_, i) => p(`${sentence(i * 2)} ${sentence(i * 2 + 1)}`));

describe("cleanDoc", () => {
  it("drops empty lines, splits blank-line gaps and trims stray spaces without changing a word", () => {
    const input = doc(
      p(),
      p("  First line.  ", br, "  Second   line.", br, br, "New paragraph."),
      p(br, "   "),
      p("Last."),
    );
    const out = cleanDoc(input);
    expect(types(out)).toEqual(["paragraph", "paragraph", "paragraph"]);
    expect(blockText(out.content![0])).toBe("First line.\nSecond line.");
    expect(blockText(out.content![1])).toBe("New paragraph.");
    expect(words(out)).toEqual(words(input));
  });

  it("keeps single line breaks — they are the author's rhythm", () => {
    const out = cleanDoc(doc(p("One.", br, "Two.", br, "Three.")));
    expect(blockText(out.content![0])).toBe("One.\nTwo.\nThree.");
  });

  it("keeps marks and paragraph settings", () => {
    const bold = { type: "text", text: "loud", marks: [{ type: "bold" }] };
    const out = cleanDoc(doc({ type: "paragraph", attrs: { textAlign: "center" }, content: [t("Say it "), bold, t(".")] }));
    expect(out.content![0].attrs).toEqual({ textAlign: "center" });
    expect(out.content![0].content![1]).toEqual(bold);
  });

  it("never returns an empty document", () => {
    expect(cleanDoc(doc(p(), p())).content).toEqual([{ type: "paragraph" }]);
    expect(isEmptyDoc(cleanDoc(doc(p())))).toBe(true);
  });
});

describe("textToDoc", () => {
  it("reads blank lines as paragraphs and single breaks as line breaks", () => {
    const out = textToDoc("First line\nsecond line\n\nAnother paragraph.\r\n\r\nThird.");
    expect(types(out)).toEqual(["paragraph", "paragraph", "paragraph"]);
    expect(blockText(out.content![0])).toBe("First line\nsecond line");
  });

  it("reads one paragraph per line when the text has no blank lines", () => {
    expect(types(textToDoc("One.\nTwo.\nThree."))).toEqual(["paragraph", "paragraph", "paragraph"]);
  });

  it("understands headings, quotes, lists, dividers, marks and image placeholders", () => {
    const out = textToDoc(
      "## A section\n\n> Quoted line\n> second\n\n- one\n- two\n\n1. first\n2. second\n\n---\n\nSome **bold**, *italic* and [a link](https://example.com).\n\n[image]",
    );
    expect(types(out)).toEqual(["heading", "blockquote", "bulletList", "orderedList", "horizontalRule", "paragraph", "paragraph"]);
    expect(out.content![0].attrs).toEqual({ level: 2 });
    const marks = out.content![5].content!.map((n) => n.marks?.[0]?.type ?? null);
    expect(marks).toEqual([null, "bold", null, "italic", null, "link", null]);
    expect(blockText(out.content![6])).toBe("[image]");
  });

  it("does not mistake arithmetic or snake_case for italics", () => {
    const out = textToDoc("5 * 3 * 2 is thirty and my_var_name stays.");
    expect(out.content![0].content).toEqual([t("5 * 3 * 2 is thirty and my_var_name stays.")]);
  });
});

describe("analyse", () => {
  it("offers pull quotes copied verbatim from the text", () => {
    const d = cleanDoc(
      doc(
        ...longText(3),
        p("What you ignore, multiplies.", br, "What you bury, blooms into something darker."),
        ...longText(3),
      ),
    );
    const a = analyse(d);
    // The short, aphoristic paragraph (whole, or one of its lines) ranks above the filler sentences.
    expect(a.pullQuotes[0]).toBe("What you ignore, multiplies. What you bury, blooms into something darker.");
    expect(a.pullQuotes.slice(1, 3).sort()).toEqual(["What you bury, blooms into something darker.", "What you ignore, multiplies."]);
    // Word for word; only line breaks inside a quoted paragraph become spaces.
    const all = (d.content ?? []).map(blockText).join("\n").replace(/\s+/g, " ");
    for (const q of a.pullQuotes) expect(all).toContain(q);
  });

  it("suggests a standfirst from the author's own sentences", () => {
    const a = analyse(cleanDoc(doc(...longText(6), p("In the end, what you delay will always find you, with interest."))));
    // The opening first, then a full sentence from the closing stretch.
    expect(a.standfirsts[0]).toMatch(/^This is sentence number 0/);
    expect(a.standfirsts[1]).toBe("In the end, what you delay will always find you, with interest.");
  });

  it("notices images bunched together at the end", () => {
    expect(analyse(cleanDoc(doc(...longText(4), fig("a"), fig("b")))).clustered).toBe(true);
    expect(analyse(cleanDoc(doc(...longText(2), fig("a"), ...longText(2), fig("b")))).clustered).toBe(false);
  });

  it("lists text blocks and images with their positions", () => {
    const a = analyse(cleanDoc(doc(p("Hello there."), fig("a"), p("[image]"), p("Bye now."))));
    expect(a.blocks.map((b) => b.index)).toEqual([0, 3]);
    expect(a.images.map((i) => [i.key, i.index])).toEqual([["a", 1]]);
    expect(a.markers).toBe(1);
  });
});

describe("arrange", () => {
  it("inserts subheadings only before paragraphs that follow text", () => {
    const d = cleanDoc(doc(...longText(5)));
    const out = arrange(d, plan({ headings: [{ beforeBlock: 0, text: "Nope" }, { beforeBlock: 2, text: "The middle part" }, { beforeBlock: 2, text: "Duplicate" }, { beforeBlock: 99, text: "Out of range" }] })).doc;
    expect(types(out)).toEqual(["paragraph", "paragraph", "heading", "paragraph", "paragraph", "paragraph"]);
    expect(blockText(out.content![2])).toBe("The middle part");
    expect(words(out)).toEqual(words(d));
  });

  it("moves the chosen cover out of the body", () => {
    const d = cleanDoc(doc(fig("cover"), ...longText(3)));
    const { doc: out, cover } = arrange(d, plan({ coverKey: "cover" }));
    expect(cover?.mediaId).toBe("cover");
    expect(types(out)).toEqual(["paragraph", "paragraph", "paragraph"]);
  });

  it("puts images where [image] placeholders are, by number when given", () => {
    const d = cleanDoc(doc(p("Intro text here."), p("[image 2]"), p("Middle text."), p("[image]"), p("End."), fig("a"), fig("b")));
    const out = arrange(d, plan({ galleries: false, alignImages: false })).doc;
    expect(types(out)).toEqual(["paragraph", "figure", "paragraph", "figure", "paragraph"]);
    expect(out.content![1].attrs!.mediaId).toBe("b");
    expect(out.content![3].attrs!.mediaId).toBe("a");
  });

  it("spreads images bunched at the end through the text, in order", () => {
    const d = cleanDoc(doc(...longText(9), fig("a"), fig("b"), fig("c")));
    const out = arrange(d, plan({ spreadImages: true, galleries: false, alignImages: false })).doc;
    const at = (out.content ?? []).map((n, i) => (n.type === "figure" ? i : -1)).filter((i) => i >= 0);
    expect(at).toHaveLength(3);
    expect(at[0]).toBeGreaterThan(0);
    expect(at[2]).toBeLessThan(out.content!.length - 1);
    expect(at.map((i) => out.content![i].attrs!.mediaId)).toEqual(["a", "b", "c"]);
    expect(new Set(at.map((i, k) => i - k)).size).toBe(3); // three separate places
    expect(words(out)).toEqual(words(d));
  });

  it("groups images that sit together into galleries: pairs, threes, and two pairs for four", () => {
    const run = (n: number) => Array.from({ length: n }, (_, i) => fig(`i${i}`));
    const g = (n: number) => arrange(cleanDoc(doc(p("Text."), ...run(n), p("More."))), plan({})).doc.content!.filter((x) => x.type === "gallery");
    expect(g(2).map((x) => (x.attrs!.images as unknown[]).length)).toEqual([2]);
    expect(g(2)[0].attrs!.columns).toBe(2);
    expect(g(3)[0].attrs!.columns).toBe(3);
    expect(g(4).map((x) => (x.attrs!.images as unknown[]).length)).toEqual([2, 2]);
    expect(g(5).map((x) => (x.attrs!.images as unknown[]).length)).toEqual([3, 2]);
  });

  it("leaves neighbouring images apart when each has its own caption", () => {
    const d = cleanDoc(doc(p("Text."), fig("a", 2400, 1600, { caption: "One" }), fig("b", 2400, 1600, { caption: "Two" }), p("More.")));
    expect(types(arrange(d, plan({ alignImages: false })).doc)).toEqual(["paragraph", "figure", "figure", "paragraph"]);
  });

  it("sizes images by shape and resolution", () => {
    const tall = fig("tall", 1200, 1800);
    const d = cleanDoc(doc(...longText(2), fig("big"), ...longText(2), fig("small", 1000, 600), ...longText(2), tall, ...longText(6)));
    const aligns = arrange(d, plan({ galleries: false })).doc.content!.filter((n) => n.type === "figure").map((n) => [n.attrs!.mediaId, n.attrs!.align]);
    expect(aligns).toEqual([["big", "wide"], ["small", "center"], ["tall", "right"]]);
  });

  it("does not float a tall image when little text follows it", () => {
    const d = cleanDoc(doc(...longText(2), fig("tall", 1200, 1800), p("Short.")));
    expect(arrange(d, plan({})).doc.content!.find((n) => n.type === "figure")!.attrs!.align).toBe("center");
  });

  it("keeps alignment the author chose", () => {
    const d = cleanDoc(doc(...longText(2), fig("a", 2400, 1600, { align: "full" }), ...longText(2)));
    expect(arrange(d, plan({})).doc.content!.find((n) => n.type === "figure")!.attrs!.align).toBe("full");
  });

  it("adds the pull quote verbatim, near its passage but not right beside it", () => {
    const d = cleanDoc(doc(...longText(4), p("What you ignore, multiplies."), ...longText(6)));
    const out = arrange(d, plan({ pullQuote: "What you ignore, multiplies." })).doc;
    const q = out.content!.findIndex((n) => n.type === "pullQuote");
    const source = out.content!.findIndex((n) => n.type === "paragraph" && blockText(n) === "What you ignore, multiplies.");
    expect(blockText(out.content![q])).toBe("What you ignore, multiplies.");
    expect(Math.abs(q - source)).toBeGreaterThan(1);
    expect(words(out)).toEqual(words(d));
  });

  it("adds no second pull quote", () => {
    const existing: JSONContent = { type: "pullQuote", attrs: { attribution: "" }, content: [t("Already here.")] };
    const d = cleanDoc(doc(...longText(3), existing, ...longText(3)));
    expect(arrange(d, plan({ pullQuote: sentence(1) })).doc.content!.filter((n) => n.type === "pullQuote")).toHaveLength(1);
  });

  it("fills only empty captions and descriptions", () => {
    const d = cleanDoc(doc(p("Text."), fig("a", 2400, 1600, { caption: "Mine" }), p("More."), fig("b"), p("End.")));
    const out = arrange(d, plan({ imageText: { a: { alt: "A desk", caption: "Theirs" }, b: { alt: "A window", caption: "Morning light" } } })).doc;
    const figs = out.content!.filter((n) => n.type === "figure").map((n) => [n.attrs!.alt, n.attrs!.caption]);
    expect(figs).toEqual([["A desk", "Mine"], ["A window", "Morning light"]]);
  });

  it("lays out pasted text plus images end to end without losing a word", () => {
    const text = Array.from({ length: 12 }, (_, i) => sentence(i)).join("\n\n");
    const pasted = cleanDoc({ ...textToDoc(text), content: [...textToDoc(text).content!, fig("one"), fig("two", 1200, 1800), fig("three")] });
    const a = analyse(pasted);
    const { doc: out, cover } = arrange(pasted, plan({ coverKey: a.images[0].key, spreadImages: true, pullQuote: a.pullQuotes[0] ?? null }));
    expect(cover?.mediaId).toBe("one");
    expect(types(out).filter((x) => x === "figure" || x === "gallery")).toHaveLength(2);
    expect(words(out)).toEqual(words(pasted));
  });
});

describe("arrange spacing", () => {
  it("keeps spread images away from images already placed in the text", () => {
    const d = cleanDoc(doc(...longText(4), p("[image]"), ...longText(4), fig("a"), fig("b")));
    const out = arrange(d, plan({ spreadImages: true, galleries: false, alignImages: false })).doc;
    const at = (out.content ?? []).map((n, i) => (n.type === "figure" ? i : -1)).filter((i) => i >= 0);
    expect(at).toHaveLength(2);
    expect(at[1] - at[0]).toBeGreaterThan(2);
  });
});

/* ------------------------------------------------------------------------ */
/* regressions found in review                                              */
/* ------------------------------------------------------------------------ */

const heading = (text: string): JSONContent => ({ type: "heading", attrs: { level: 2 }, content: [t(text)] });
const gallery = (ids: string[], caption = ""): JSONContent => ({
  type: "gallery",
  attrs: { images: ids.map((id) => ({ mediaId: id, src: `/media/${id}.jpg`, alt: "", width: 2400, height: 1600 })), caption, columns: 2 },
});
const figureIds = (d: JSONContent) => (d.content ?? []).filter((n) => n.type === "figure").map((n) => n.attrs!.mediaId);

describe("arrange: [image] placeholders", () => {
  it("counts [image N] over the images as added, even when the first one became the cover", () => {
    const d = cleanDoc(doc(p("Intro text here."), p("[image 2]"), p("Middle text."), p("[image 3]"), p("End."), fig("a"), fig("b"), fig("c")));
    const out = arrange(d, plan({ coverKey: "a", galleries: false, alignImages: false })).doc;
    expect(types(out)).toEqual(["paragraph", "figure", "paragraph", "figure", "paragraph"]);
    expect(figureIds(out)).toEqual(["b", "c"]);
  });

  it("gives numbered placeholders their image before plain ones take the rest", () => {
    const d = cleanDoc(doc(p("One."), p("[image]"), p("Two."), p("[image 1]"), p("Three."), fig("a"), fig("b")));
    const out = arrange(d, plan({ galleries: false, alignImages: false })).doc;
    expect(types(out)).toEqual(["paragraph", "figure", "paragraph", "figure", "paragraph"]);
    expect(figureIds(out)).toEqual(["b", "a"]);
  });

  it("drops a placeholder for the cover instead of shifting every other image along", () => {
    const d = cleanDoc(doc(p("[image 1]"), p("One."), p("[image 2]"), p("Two."), fig("a"), fig("b")));
    const out = arrange(d, plan({ coverKey: "a", galleries: false, alignImages: false })).doc;
    expect(types(out)).toEqual(["paragraph", "figure", "paragraph"]);
    expect(figureIds(out)).toEqual(["b"]);
  });

  it("leaves images put at the very start or end by [image] where the author put them when spreading", () => {
    const end = cleanDoc(doc(...longText(8), p("[image]"), fig("a")));
    expect(types(arrange(end, plan({ spreadImages: true, galleries: false, alignImages: false })).doc).at(-1)).toBe("figure");
    const start = cleanDoc(doc(p("[image]"), ...longText(8), fig("a"), fig("b")));
    const out = arrange(start, plan({ spreadImages: true, galleries: false, alignImages: false })).doc;
    expect(out.content![0].attrs!.mediaId).toBe("a");
    // The other image is still spread into the text, not left at the end.
    expect(types(out).at(-1)).toBe("paragraph");
    expect(figureIds(out)).toEqual(["a", "b"]);
  });
});

describe("arrange: images", () => {
  it("never drops a photo credit by merging the image into a gallery", () => {
    const d = cleanDoc(doc(p("Text."), fig("a", 2400, 1600, { credit: "Photo: Ana Ruiz" }), fig("b"), p("More.")));
    const out = arrange(d, plan({ alignImages: false })).doc;
    expect(JSON.stringify(out)).toContain("Photo: Ana Ruiz");
  });

  it("puts bunched images back where they were when the text has nowhere to take them", () => {
    // Every paragraph follows a heading, so there is no gap between two paragraphs.
    const d = cleanDoc(doc(fig("a"), fig("b"), heading("One"), p(sentence(1)), heading("Two"), p(sentence(2)), heading("Three"), p(sentence(3))));
    const out = arrange(d, plan({ spreadImages: true, galleries: false, alignImages: false })).doc;
    expect(types(out).slice(0, 2)).toEqual(["figure", "figure"]);
    expect(figureIds(out)).toEqual(["a", "b"]);
  });

  it("only reshapes the gallery the cover came out of", () => {
    const d = cleanDoc(doc(p("One."), gallery(["solo"]), p("Two."), gallery(["c", "d"], "Pair"), p("Three.")));
    const { doc: out, cover } = arrange(d, plan({ coverKey: "c", alignImages: false }));
    expect(cover?.mediaId).toBe("c");
    expect(types(out)).toEqual(["paragraph", "gallery", "paragraph", "figure", "paragraph"]);
    expect(out.content![3].attrs).toMatchObject({ mediaId: "d", caption: "Pair" });
  });
});

describe("arrange: pull quote", () => {
  it("still adds the quote the author picked when the piece is too short to keep it apart", () => {
    const d = cleanDoc(doc(p(sentence(1)), p("What you ignore, multiplies."), p(sentence(2))));
    const out = arrange(d, plan({ pullQuote: "What you ignore, multiplies." })).doc;
    expect(out.content!.filter((n) => n.type === "pullQuote").map(blockText)).toEqual(["What you ignore, multiplies."]);
    expect(words(out)).toEqual(words(d));
  });
});

describe("analyse: sentences", () => {
  it("does not cut a quote out of the middle of a number or after an abbreviation", () => {
    const d = cleanDoc(
      doc(
        ...longText(3),
        p("Prices rose 3.5 percent and nobody is ever ready for that."),
        p("Dr. Okafor is never late for anything."),
        p("The U.S. is always slow to admit it."),
        ...longText(3),
      ),
    );
    const { pullQuotes, standfirsts } = analyse(d);
    for (const q of [...pullQuotes, ...standfirsts]) {
      expect(q).not.toMatch(/^(5 percent|Okafor|S\. is|is always)/);
    }
  });
});

describe("cleanDoc: code", () => {
  it("leaves the spacing inside inline code alone", () => {
    const code: JSONContent = { type: "text", text: "a  =  1", marks: [{ type: "code" }] };
    const out = cleanDoc(doc({ type: "paragraph", content: [t("Set "), code, t(" first.")] }));
    expect(out.content![0].content![1]).toEqual(code);
  });
});

describe("textToDoc: words stay as written", () => {
  it("keeps the author's list numbers", () => {
    const out = textToDoc("Intro.\n\n3. Third\n4. Fourth\n\nOutro.");
    expect(types(out)).toEqual(["paragraph", "orderedList", "paragraph"]);
    expect(out.content![1].attrs).toEqual({ start: 3 });
  });

  it("does not turn a line that starts with a number into a list and lose the number", () => {
    const out = textToDoc("It began badly.\n\n1984. That was the year it all changed.\n\n1. one\n1. one again");
    expect(types(out)).toEqual(["paragraph", "paragraph", "paragraph"]);
    expect(blockText(out.content![1])).toBe("1984. That was the year it all changed.");
    expect(blockText(out.content![2])).toBe("1. one\n1. one again");
  });

  it("keeps list lines in one list when the text has no blank lines", () => {
    const out = textToDoc("Intro.\n- one\n- two\n1. first\n2. second\nOutro.");
    expect(types(out)).toEqual(["paragraph", "bulletList", "orderedList", "paragraph"]);
    expect(out.content![2].attrs).toEqual({ start: 1 });
    expect(out.content![2].content).toHaveLength(2);
  });

  it("reads a ## line as a subheading even when the paragraph follows straight on", () => {
    const out = textToDoc("## Part one\nThe first paragraph.\nIts second line.\n\nMore.");
    expect(types(out)).toEqual(["heading", "paragraph", "paragraph"]);
    expect(blockText(out.content![1])).toBe("The first paragraph.\nIts second line.");
  });

  it("keeps brackets inside a link address", () => {
    const out = textToDoc("See [the page](https://en.wikipedia.org/wiki/Mercury_(planet)) now.");
    expect(out.content![0].content).toEqual([
      t("See "),
      { type: "text", text: "the page", marks: [{ type: "link", attrs: { href: "https://en.wikipedia.org/wiki/Mercury_(planet)" } }] },
      t(" now."),
    ]);
  });
});

describe("pipeline invariants", () => {
  // A small seeded generator, so a failure always reproduces.
  const rng = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const allNodes = (d: JSONContent): JSONContent[] => [d, ...(d.content ?? []).flatMap(allNodes)];
  const imageIds = (d: JSONContent) =>
    (d.content ?? []).flatMap((n) =>
      n.type === "figure" ? [String(n.attrs!.mediaId)] : n.type === "gallery" ? (n.attrs!.images as FigureAttrs[]).map((i) => String(i.mediaId)) : [],
    );
  /** Text with its marks, in order: bold/italic/links must survive along with the words. */
  const marked = (d: JSONContent) =>
    (d.content ?? [])
      .filter((n) => n.type !== "pullQuote" && n.type !== "heading" && n.type !== "figure" && n.type !== "gallery")
      .flatMap(allNodes)
      .filter((n) => n.type === "text" && n.marks?.length)
      .map((n) => `${n.marks!.map((m) => m.type).join("+")}:${n.text!.trim()}`);

  it("never changes, loses or repeats a word, a mark or an image", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = rng(seed);
      const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
      const blocks: JSONContent[] = [];
      let img = 0;
      const count = 1 + Math.floor(r() * 18);
      for (let i = 0; i < count; i++) {
        const kind = r();
        if (kind < 0.45) blocks.push(p(`${sentence(i)} `, { type: "text", text: `word${i}`, marks: [{ type: pick(["bold", "italic"]) }] }, br, br, "  What you ignore, multiplies.  "));
        else if (kind < 0.55) blocks.push(heading(`Part ${i}`));
        else if (kind < 0.65) blocks.push(p(`[image${r() < 0.5 ? ` ${1 + Math.floor(r() * 6)}` : ""}]`));
        else if (kind < 0.7) blocks.push(gallery([`g${img++}`, `g${img++}`]));
        else if (kind < 0.75) blocks.push({ type: "bulletList", content: [{ type: "listItem", content: [p(`Item ${i}.`)] }] });
        else blocks.push(fig(`f${img++}`, pick([2400, 1200, 800]), pick([1600, 1800, 800]), r() < 0.2 ? { caption: `Caption ${i}` } : {}));
      }
      const d = cleanDoc(doc(...blocks));
      const a = analyse(d);
      const standalone = a.images.filter((x) => !x.inGallery);
      const p0 = plan({
        coverKey: r() < 0.6 && standalone.length ? pick(standalone).key : null,
        spreadImages: r() < 0.6,
        galleries: r() < 0.7,
        alignImages: r() < 0.7,
        pullQuote: r() < 0.6 ? (a.pullQuotes[0] ?? null) : null,
      });
      const { doc: out, cover } = arrange(d, p0);
      const ctx = `seed ${seed}`;

      expect(words(out), ctx).toEqual(words(d).filter((w) => !/^[[({]?(image|img|photo|picture|pic)\b/i.test(w) && !/^\d+[\])}]$/.test(w)));
      expect(marked(out), ctx).toEqual(marked(d));
      expect([...imageIds(out), ...(cover ? [String(cover.mediaId)] : [])].sort(), ctx).toEqual(imageIds(d).sort());
      for (const n of allNodes(out)) if (n.type === "text") expect(n.text, ctx).not.toBe("");
      for (const q of out.content!.filter((n) => n.type === "pullQuote")) {
        expect(words(d).join(" "), ctx).toContain(blockText(q));
      }
    }
  });

  it("copes with empty, image-only and heading-only documents", () => {
    for (const d of [doc(), doc(p()), doc(fig("a"), fig("b")), doc(heading("Only")), doc(gallery(["a", "b"]))]) {
      const clean = cleanDoc(d);
      const a = analyse(clean);
      const out = arrange(clean, plan({ coverKey: a.images[0]?.key ?? null, spreadImages: true, pullQuote: "Nothing here." })).doc;
      expect(out.content!.length).toBeGreaterThan(0);
      expect(out.content!.some((n) => n.type === "pullQuote")).toBe(false);
    }
  });

  it("handles a very long paste quickly", () => {
    const text = Array.from({ length: 3000 }, (_, i) => `${sentence(i)} ${sentence(i + 1)}`).join("\n\n");
    const started = Date.now();
    const d = cleanDoc({ type: "doc", content: [...textToDoc(text.replace(/\n/g, "\r\n")).content!, ...Array.from({ length: 40 }, (_, i) => fig(`x${i}`))] });
    const a = analyse(d);
    const out = arrange(d, plan({ coverKey: "x0", spreadImages: true, pullQuote: a.pullQuotes[0] ?? null })).doc;
    expect(Date.now() - started).toBeLessThan(3000);
    expect(words(out)).toEqual(words(d));
  });
});
