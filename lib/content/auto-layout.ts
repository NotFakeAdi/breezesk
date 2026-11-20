import type { FigureAttrs, GalleryImage, JSONContent } from "./types";

/**
 * Auto layout: turns a plainly written article (text plus images in order)
 * into the magazine's layout. Pure functions, no I/O — the editor's Auto
 * layout dialog runs them in the browser.
 *
 * The one rule: the author's words are never changed. These functions only
 * tidy pasted formatting (empty lines, stray spaces), move and size images,
 * and insert extras the author approves in the dialog (subheadings, a pull
 * quote copied verbatim from the text, captions in empty caption fields).
 *
 * Pipeline: cleanDoc → analyse (feeds the dialog and the optional AI draft,
 * whose block indexes refer to the cleaned doc) → arrange.
 */

export type BlockKind = "paragraph" | "heading" | "quote" | "list" | "other";

export type TextBlock = { index: number; kind: BlockKind; text: string };

export type LayoutImage = {
  /** Stable identity: the media id when there is one, else the src. */
  key: string;
  /** Position of the figure / gallery in the cleaned doc. */
  index: number;
  attrs: FigureAttrs;
  inGallery: boolean;
};

export type Analysis = {
  blocks: TextBlock[];
  images: LayoutImage[];
  words: number;
  paragraphs: number;
  headings: number;
  hasPullQuote: boolean;
  /** `[image]` placeholder lines in the text. */
  markers: number;
  /** All the standalone images sit together at the start or the end, away from the text. */
  clustered: boolean;
  /** Short, quotable lines copied verbatim from the text, best first. */
  pullQuotes: string[];
  /** Standfirst suggestions taken from the author's own sentences, best first. */
  standfirsts: string[];
};

export type LayoutPlan = {
  /** Image key to use as the cover; it moves out of the body. */
  coverKey: string | null;
  /** Spread images that sit together at the start or end through the text. */
  spreadImages: boolean;
  /** Images next to each other become a side-by-side gallery. */
  galleries: boolean;
  /** Size images by shape: wide landscapes, tall images beside the text. */
  alignImages: boolean;
  /** A line copied from the text, shown large as a pull quote. */
  pullQuote: string | null;
  /** Subheadings to insert before the given block index of the cleaned doc. */
  headings: { beforeBlock: number; text: string }[];
  /** Captions and descriptions by image key; only fill fields that are empty. */
  imageText: Record<string, { alt?: string; caption?: string }>;
};

export const EMPTY_PLAN: LayoutPlan = {
  coverKey: null,
  spreadImages: false,
  galleries: true,
  alignImages: true,
  pullQuote: null,
  headings: [],
  imageText: {},
};

/* ------------------------------------------------------------------------ */
/* text helpers                                                             */
/* ------------------------------------------------------------------------ */

const MARKER_RE = /^\s*[[({]\s*(?:image|img|photo|picture|pic)\s*#?\s*(\d+)?\s*[\])}]\s*$/i;

function inlineText(nodes: JSONContent[] | undefined): string {
  let out = "";
  for (const n of nodes ?? []) {
    if (n.type === "text") out += n.text ?? "";
    else if (n.type === "hardBreak") out += "\n";
  }
  return out;
}

/** Plain text of a block; line breaks become "\n". */
export function blockText(node: JSONContent): string {
  switch (node.type) {
    case "paragraph":
    case "heading":
    case "pullQuote":
    case "codeBlock":
      return inlineText(node.content);
    default:
      return (node.content ?? []).map(blockText).filter(Boolean).join("\n");
  }
}

function kindOf(node: JSONContent): BlockKind | null {
  switch (node.type) {
    case "paragraph":
      return "paragraph";
    case "heading":
      return "heading";
    case "blockquote":
    case "pullQuote":
      return "quote";
    case "bulletList":
    case "orderedList":
      return "list";
    case "callout":
    case "codeBlock":
    case "table":
      return "other";
    default:
      return null;
  }
}

export function countWordsIn(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

function isMarker(node: JSONContent): RegExpMatchArray | null {
  return node.type === "paragraph" ? blockText(node).match(MARKER_RE) : null;
}

function imageKey(attrs: { mediaId: string | null; src: string }): string {
  return attrs.mediaId ?? attrs.src;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Normalised text for verbatim comparisons (quotes, dashes and spacing vary between sources). */
function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------------------------ */
/* clean                                                                    */
/* ------------------------------------------------------------------------ */

function isBlankInline(n: JSONContent): boolean {
  return n.type === "hardBreak" || (n.type === "text" && !(n.text ?? "").trim());
}

const isCode = (n: JSONContent) => !!n.marks?.some((m) => m.type === "code");

/** Trims one run of inline nodes: no leading/trailing breaks or spaces, single spaces, no spaces around line breaks. */
function tidyInline(nodes: JSONContent[]): JSONContent[] {
  // Spacing inside inline code is part of the code, so it isn't collapsed.
  const list = nodes.map((n) => (n.type === "text" && !isCode(n) ? { ...n, text: (n.text ?? "").replace(/[ \t]{2,}/g, " ") } : n));
  while (list.length && isBlankInline(list[0])) list.shift();
  while (list.length && isBlankInline(list[list.length - 1])) list.pop();
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (n.type !== "text") continue;
    let text = n.text ?? "";
    const prev = list[i - 1];
    const next = list[i + 1];
    if (!prev || prev.type === "hardBreak") text = text.replace(/^\s+/, "");
    if (!next || next.type === "hardBreak") text = text.replace(/\s+$/, "");
    list[i] = { ...n, text };
  }
  return list.filter((n) => n.type !== "text" || (n.text ?? "") !== "");
}

/** Splits a paragraph at blank lines (two or more line breaks in a row). */
function splitParagraph(node: JSONContent): JSONContent[] {
  const parts: JSONContent[][] = [[]];
  const content = node.content ?? [];
  for (let i = 0; i < content.length; i++) {
    const n = content[i];
    if (n.type === "hardBreak") {
      // Look ahead past whitespace-only text for another break.
      let j = i + 1;
      while (j < content.length && content[j].type === "text" && !(content[j].text ?? "").trim()) j++;
      if (j < content.length && content[j].type === "hardBreak") {
        while (j < content.length && isBlankInline(content[j])) j++;
        parts.push([]);
        i = j - 1;
        continue;
      }
    }
    parts[parts.length - 1].push(n);
  }
  return parts
    .map((p) => tidyInline(p))
    .filter((p) => p.some((n) => n.type !== "hardBreak"))
    .map((p) => ({ ...node, content: p }));
}

function cleanBlock(node: JSONContent): JSONContent[] {
  switch (node.type) {
    case "paragraph":
      return splitParagraph(node);
    case "heading": {
      const content = tidyInline(node.content ?? []);
      return content.length ? [{ ...node, content }] : [];
    }
    case "blockquote": {
      const content = (node.content ?? []).flatMap(cleanBlock);
      return content.length ? [{ ...node, content }] : [];
    }
    case "figure":
      return typeof node.attrs?.src === "string" && node.attrs.src ? [node] : [];
    case "gallery":
      return Array.isArray(node.attrs?.images) && node.attrs.images.length ? [node] : [];
    default:
      return [node];
  }
}

/** Tidies pasted formatting without touching a word: drops empty lines, splits blank-line gaps into paragraphs, trims stray spaces. */
export function cleanDoc(doc: JSONContent | null | undefined): JSONContent {
  const content = (doc?.content ?? []).flatMap((n) => cleanBlock(clone(n)));
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

/* ------------------------------------------------------------------------ */
/* analyse                                                                  */
/* ------------------------------------------------------------------------ */

/** "Dr.", "St.", "e.g.", "U.S.", initials: a full stop that usually doesn't end the sentence. */
const ABBREVIATION = /^(?:mr|mrs|ms|dr|prof|st|mt|jr|sr|vs|etc|approx|cf|(?:\p{L}\.)*\p{L})\.$/iu;

/**
 * Splits a line into sentences, each a verbatim slice of it. A sentence ends at
 * . ! ? or … followed by a space, so "3.5" or "example.com" never split, and
 * not after an abbreviation or before a lowercase word ("e.g. this"): a cut
 * there would offer a fragment ("5 percent…", "Smith is…") as a quote.
 */
function sentencesOf(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split("\n")) {
    let start = 0;
    for (const m of line.matchAll(/[.!?…]+["'’”)]*(?=\s|$)/g)) {
      const end = m.index + m[0].length;
      const rest = line.slice(end).trimStart();
      const word = line.slice(start, end).trim().split(/\s+/).pop()?.replace(/^[("'‘“]+/, "") ?? "";
      if (rest && (/^\p{Ll}/u.test(rest) || (m[0] === "." && ABBREVIATION.test(word)))) continue;
      const s = line.slice(start, end).trim();
      if (s) out.push(s);
      start = end;
    }
    const s = line.slice(start).trim();
    if (s) out.push(s);
  }
  return out;
}

const CONJUNCTION = /^(and|but|or|so|because|then|which|that)\b/i;
const APHORISM = /\b(is|isn't|is not|are|never|always|every|nothing|everything|what you|the only|no one|most people)\b/i;

/** Sentences that lean on the one before ("It remembers.") make poor quotes on their own. */
const LEANS_BACK = /^(it|it’s|it's|that|this|these|those|they|he|she|which|there)\b/i;

function scorePullQuote(text: string, standalone: boolean, position: number): number {
  const words = countWordsIn(text);
  if (words < 3 || words > 20 || text.length < 18 || text.length > 130) return -Infinity;
  if (!/[.!?…]["'’”)]*$/.test(text)) return -Infinity;
  if (/["“”]/.test(text) || /^\W/.test(text) || /:\s*$/.test(text)) return -Infinity;
  let score = 3 - Math.abs(words - 9) / 4;
  if (standalone) score += 1.5;
  if (APHORISM.test(text)) score += 1;
  if (CONJUNCTION.test(text)) score -= 1.2;
  if (LEANS_BACK.test(text)) score -= standalone ? 0.6 : 1.8;
  if (/\?\s*$/.test(text)) score -= 0.5;
  if (/\d/.test(text)) score -= 0.8;
  if (/\b(I|my|me)\b/.test(text)) score -= 0.3;
  if (position > 0.25 && position < 0.8) score += 1;
  else if (position < 0.12 || position > 0.92) score -= 2;
  return score;
}

function standfirstCandidates(paragraphs: string[]): string[] {
  const take = (text: string, max = 200): string | null => {
    let out = "";
    for (const s of sentencesOf(text)) {
      const next = out ? `${out} ${s}` : s;
      if (next.length > max) break;
      out = next;
      if (out.length >= 70) break;
    }
    return out.length >= 30 ? out : null;
  };
  const found: string[] = [];
  // The opening sets the piece up; a full sentence from the closing stretch often states its idea.
  const opening = paragraphs[0] ? take(paragraphs[0]) : null;
  if (opening) found.push(opening);
  const tail = paragraphs.slice(Math.floor(paragraphs.length * 0.6)).reverse();
  for (const p of tail) {
    const s = sentencesOf(p).find((x) => {
      const w = countWordsIn(x);
      return w >= 9 && w <= 30 && x.length <= 200 && /[.!?…]["'’”)]*$/.test(x) && !CONJUNCTION.test(x) && !LEANS_BACK.test(x) && !x.includes(":");
    });
    if (s) {
      found.push(s);
      break;
    }
  }
  return [...new Set(found)];
}

export function analyse(doc: JSONContent): Analysis {
  const content = doc.content ?? [];
  const blocks: TextBlock[] = [];
  const images: LayoutImage[] = [];
  let markers = 0;
  let headings = 0;
  let hasPullQuote = false;

  content.forEach((node, index) => {
    if (node.type === "figure") {
      const attrs = node.attrs as FigureAttrs;
      images.push({ key: imageKey(attrs), index, attrs, inGallery: false });
      return;
    }
    if (node.type === "gallery") {
      for (const img of (node.attrs?.images ?? []) as GalleryImage[]) {
        const attrs: FigureAttrs = { ...img, caption: "", credit: "", align: "center" };
        images.push({ key: imageKey(attrs), index, attrs, inGallery: true });
      }
      return;
    }
    if (isMarker(node)) {
      markers++;
      return;
    }
    if (node.type === "pullQuote") hasPullQuote = true;
    if (node.type === "heading") headings++;
    const kind = kindOf(node);
    const text = blockText(node).trim();
    if (kind && text) blocks.push({ index, kind, text });
  });

  const paragraphBlocks = blocks.filter((b) => b.kind === "paragraph");
  const words = blocks.reduce((sum, b) => sum + countWordsIn(b.text), 0);

  // Pull quote candidates: short paragraphs, lines and sentences, scored. All verbatim.
  const scored: { text: string; score: number }[] = [];
  let seen = 0;
  const consider = (text: string, standalone: boolean, at: number, bonus = 0) => {
    const score = scorePullQuote(text, standalone, words ? at / words : 0.5) + bonus;
    if (score > -Infinity) scored.push({ text, score });
  };
  for (const b of paragraphBlocks) {
    const lines = b.text.split("\n");
    const whole = lines.join(" ");
    // A short paragraph of a few lines ("The universe doesn't punish. It remembers.") quotes well as a whole.
    if (lines.length > 1) consider(whole, true, seen + countWordsIn(whole) / 2, 0.8);
    for (const line of lines) {
      const sentences = sentencesOf(line);
      if (sentences.length > 1) consider(line, true, seen + countWordsIn(line) / 2, 0.5);
      for (const s of sentences) {
        // A sentence that makes up a whole line reads as a deliberate statement.
        consider(s, sentences.length === 1, seen + countWordsIn(s) / 2);
        seen += countWordsIn(s);
      }
    }
  }
  const pullQuotes: string[] = [];
  for (const { text } of scored.sort((a, b) => b.score - a.score)) {
    if (!pullQuotes.some((q) => norm(q) === norm(text))) pullQuotes.push(text);
    if (pullQuotes.length >= 5) break;
  }

  // Images bunched together at the very start or end of the article.
  const standalone = content.map((n, i) => (n.type === "figure" ? i : -1)).filter((i) => i >= 0);
  const runAtEdge = (() => {
    if (standalone.length < 2 || content.some((n) => n.type === "gallery")) return false;
    const first = standalone[0];
    const last = standalone[standalone.length - 1];
    if (last - first !== standalone.length - 1) return false;
    const textAround = content.filter((n, i) => (i < first || i > last) && n.type === "paragraph").length;
    return textAround >= 3 && (first === 0 || last === content.length - 1);
  })();

  return {
    blocks,
    images,
    words,
    paragraphs: paragraphBlocks.length,
    headings,
    hasPullQuote,
    markers,
    clustered: runAtEdge,
    pullQuotes,
    standfirsts: standfirstCandidates(paragraphBlocks.map((b) => b.text)),
  };
}

/* ------------------------------------------------------------------------ */
/* arrange                                                                  */
/* ------------------------------------------------------------------------ */

const isText = (n: JSONContent | undefined) => !!n && (n.type === "paragraph" || n.type === "blockquote" || n.type === "bulletList" || n.type === "orderedList");
const isImage = (n: JSONContent | undefined) => !!n && (n.type === "figure" || n.type === "gallery");

function headingNode(text: string): JSONContent {
  return { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] };
}

function wordsBefore(nodes: JSONContent[]): number[] {
  const out: number[] = [];
  let total = 0;
  for (const n of nodes) {
    out.push(total);
    if (isText(n)) total += countWordsIn(blockText(n));
  }
  out.push(total);
  return out;
}

/** Boundaries between two text blocks where a figure or quote can sit without crowding a heading. */
function textSlots(nodes: JSONContent[]): number[] {
  const slots: number[] = [];
  for (let i = 1; i < nodes.length; i++) {
    if (isText(nodes[i - 1]) && nodes[i].type === "paragraph") slots.push(i);
  }
  return slots;
}

/**
 * Picks `count` slots spread evenly by word count, never two in the same or
 * neighbouring places, and away from images already in the text when there
 * is room.
 */
function spreadSlots(nodes: JSONContent[], count: number): number[] {
  const slots = textSlots(nodes);
  if (!slots.length || !count) return [];
  const words = wordsBefore(nodes);
  const total = words[nodes.length] || 1;
  const nearImage = (s: number) => [s - 2, s - 1, s, s + 1].some((k) => isImage(nodes[k]));
  const chosen: number[] = [];
  for (let j = 0; j < count; j++) {
    const target = (total * (j + 1)) / (count + 1);
    const cost = (s: number) => Math.abs(words[s] - target) + (nearImage(s) ? total : 0) + (chosen.some((c) => Math.abs(c - s) < 2) ? 2 * total : 0);
    let best = -1;
    for (const s of slots) {
      if (chosen.includes(s)) continue;
      if (best < 0 || cost(s) < cost(best)) best = s;
    }
    if (best >= 0) chosen.push(best);
  }
  return chosen.sort((a, b) => a - b);
}

function fillImageText(attrs: FigureAttrs | GalleryImage, text: LayoutPlan["imageText"], withCaption: boolean) {
  const extra = text[imageKey(attrs)];
  if (!extra) return attrs;
  const next = { ...attrs };
  if (!next.alt.trim() && extra.alt?.trim()) next.alt = extra.alt.trim();
  if (withCaption && "caption" in next && !next.caption.trim() && extra.caption?.trim()) next.caption = extra.caption.trim();
  return next;
}

/** Just the gallery-image fields, so nothing that belongs to a figure (or anything unknown) is carried across. */
function pickImage({ mediaId, src, alt, width, height }: GalleryImage): GalleryImage {
  return { mediaId, src, alt, width, height };
}

function toGallery(figures: FigureAttrs[]): JSONContent {
  const captions = figures.map((f) => f.caption.trim()).filter(Boolean);
  const n = figures.length;
  return {
    type: "gallery",
    attrs: {
      images: figures.map(pickImage),
      caption: captions[0] ?? "",
      columns: n === 2 || n === 4 ? 2 : 3,
    },
  };
}

/** Builds the laid-out document. `doc` must be the cleaned doc the plan's indexes refer to. */
export function arrange(doc: JSONContent, plan: LayoutPlan): { doc: JSONContent; cover: FigureAttrs | null } {
  let nodes = clone(doc.content ?? []);

  // 1. Subheadings, by index into the cleaned doc (inserted back to front so indexes hold).
  const headings = [...plan.headings]
    .filter((h, i, all) => h.text.trim() && all.findIndex((x) => x.beforeBlock === h.beforeBlock) === i)
    .sort((a, b) => b.beforeBlock - a.beforeBlock);
  for (const h of headings) {
    const i = h.beforeBlock;
    if (i <= 0 || i >= nodes.length) continue;
    if (nodes[i].type !== "paragraph" || isMarker(nodes[i]) || nodes[i - 1].type === "heading") continue;
    if (!nodes.slice(0, i).some((n) => isText(n))) continue;
    nodes.splice(i, 0, headingNode(h.text.trim()));
  }

  // 2. Captions and descriptions, only where the author left them empty.
  nodes = nodes.map((n) => {
    if (n.type === "figure") return { ...n, attrs: fillImageText(n.attrs as FigureAttrs, plan.imageText, true) };
    if (n.type === "gallery") {
      const images = ((n.attrs?.images ?? []) as GalleryImage[]).map((img) => fillImageText(img, plan.imageText, false));
      return { ...n, attrs: { ...n.attrs, images } };
    }
    return n;
  });

  // The images in the order the author added them, before the cover leaves: what `[image 2]` counts
  // (and what the dialog numbers), so choosing a cover doesn't shift every number by one.
  const numbered = nodes.filter((n) => n.type === "figure");

  // 3. Cover: the chosen image leaves the body.
  let cover: FigureAttrs | null = null;
  if (plan.coverKey) {
    const at = nodes.findIndex((n) => n.type === "figure" && imageKey(n.attrs as FigureAttrs) === plan.coverKey);
    if (at >= 0) {
      cover = nodes[at].attrs as FigureAttrs;
      nodes.splice(at, 1);
    } else {
      for (let g = 0; g < nodes.length; g++) {
        const n = nodes[g];
        if (n.type !== "gallery") continue;
        const images = (n.attrs?.images ?? []) as GalleryImage[];
        const j = images.findIndex((img) => imageKey(img) === plan.coverKey);
        if (j < 0) continue;
        cover = { ...pickImage(images[j]), caption: "", credit: "", align: "center" };
        // Only this gallery changes shape: what's left is nothing, a single image, or a smaller gallery.
        const left = images.filter((_, k) => k !== j);
        const rest: JSONContent[] =
          left.length === 0
            ? []
            : left.length === 1
              ? [{ type: "figure", attrs: { ...pickImage(left[0]), caption: String(n.attrs?.caption ?? ""), credit: "", align: "center" } }]
              : [{ ...n, attrs: { ...n.attrs, images: left } }];
        nodes.splice(g, 1, ...rest);
        break;
      }
    }
  }

  // 4. [image] placeholders take images in order (or by number), moved from where they were.
  const placed = new Set<JSONContent>();
  const markerAt = nodes.map((n, i) => (isMarker(n) ? i : -1)).filter((i) => i >= 0);
  if (markerAt.length) {
    const inBody = new Set(nodes.filter((n) => n.type === "figure"));
    // null: the placeholder's image is the cover, already at the top of the page.
    const assign = new Map<number, JSONContent | null>();
    // Numbered placeholders first, so an "[image]" line above "[image 1]" doesn't take its picture.
    for (const i of markerAt) {
      const pick = numbered[Number(isMarker(nodes[i])?.[1] ?? 0) - 1];
      if (!pick || placed.has(pick)) continue; // no such image, or asked for twice: treated as a plain [image]
      if (!inBody.has(pick)) {
        assign.set(i, null);
        continue;
      }
      placed.add(pick);
      assign.set(i, pick);
    }
    const rest = [...inBody].filter((f) => !placed.has(f));
    for (const i of markerAt) {
      if (assign.has(i)) continue;
      const pick = rest.shift();
      if (!pick) break;
      placed.add(pick);
      assign.set(i, pick);
    }
    nodes = nodes.flatMap((n, i) => {
      const pick = assign.get(i);
      if (pick) return [pick];
      if (isMarker(n) || placed.has(n)) return [];
      return [n];
    });
  }

  // 5. Images bunched at the start or end are spread through the text. Images an [image] line put
  //    there stay where the author asked for them.
  if (plan.spreadImages) {
    const isLoose = (n: JSONContent) => n.type === "figure" && !placed.has(n);
    let first = 0;
    while (first < nodes.length && isLoose(nodes[first])) first++;
    let last = nodes.length;
    while (last > first && isLoose(nodes[last - 1])) last--;
    const loose = [...nodes.slice(0, first), ...nodes.slice(last)];
    const middle = nodes.slice(first, last);
    // Not more stops than every other paragraph; extra images double up as galleries.
    const stops = Math.max(1, Math.min(loose.length, Math.floor(textSlots(middle).length / 2) || 1));
    const at = loose.length ? spreadSlots(middle, stops) : [];
    // With no gap between two paragraphs to use, the images stay where they were.
    if (at.length) {
      const groups: JSONContent[][] = at.map(() => []);
      loose.forEach((f, k) => groups[Math.min(at.length - 1, Math.floor((k * at.length) / loose.length))].push(f));
      for (let g = at.length - 1; g >= 0; g--) middle.splice(at[g], 0, ...groups[g]);
      nodes = middle;
    }
  }

  // 6. Images that sit next to each other become a gallery (unless each has its own caption). A gallery
  //    has one caption and no credits, so a run with a credit in it stays as single images.
  if (plan.galleries) {
    const out: JSONContent[] = [];
    for (let i = 0; i < nodes.length; ) {
      if (nodes[i].type !== "figure") {
        out.push(nodes[i++]);
        continue;
      }
      let j = i;
      while (j < nodes.length && nodes[j].type === "figure") j++;
      const run = nodes.slice(i, j).map((n) => n.attrs as FigureAttrs);
      const captioned = run.filter((f) => f.caption.trim()).length;
      if (run.length >= 2 && captioned <= 1 && !run.some((f) => f.credit.trim())) {
        // Rows of three, but four images make two pairs rather than three and one.
        for (let k = 0; k < run.length; ) {
          const left = run.length - k;
          const chunk = run.slice(k, k + (left === 4 ? 2 : Math.min(3, left)));
          k += chunk.length;
          out.push(chunk.length === 1 ? { type: "figure", attrs: chunk[0] } : toGallery(chunk));
        }
      } else {
        out.push(...nodes.slice(i, j));
      }
      i = j;
    }
    nodes = out;
  }

  // 7. Size single images by shape, in the rhythm of the rest of the magazine.
  if (plan.alignImages) {
    let landscape = 0;
    let tall = 0;
    nodes = nodes.map((n, i) => {
      if (n.type !== "figure") return n;
      const a = n.attrs as FigureAttrs;
      if (a.align !== "center" || !a.width || !a.height) return n;
      const ratio = a.width / a.height;
      let align: FigureAttrs["align"] = "center";
      if (ratio >= 1.3) {
        align = a.width >= 1400 && landscape++ % 2 === 0 ? "wide" : "center";
      } else if (ratio <= 0.85) {
        // Floated beside the text only when enough text follows to wrap around it.
        let after = 0;
        for (let k = i + 1; k < nodes.length && nodes[k].type === "paragraph"; k++) after += countWordsIn(blockText(nodes[k]));
        const roomy = nodes[i - 1]?.type === "paragraph" && after >= 110;
        if (roomy) align = tall++ % 2 === 0 ? "right" : "left";
      }
      return align === a.align ? n : { ...n, attrs: { ...a, align } };
    });
  }

  // 8. Pull quote, copied verbatim, on the same stretch of the page as its passage
  //    but far enough away (about 150 words) that it doesn't read as an echo.
  const quote = plan.pullQuote?.trim();
  if (quote && !nodes.some((n) => n.type === "pullQuote")) {
    const source = nodes.findIndex((n) => n.type === "paragraph" && norm(blockText(n)).includes(norm(quote)));
    const calm = (s: number) =>
      !isImage(nodes[s - 1]) && !isImage(nodes[s]) && !isImage(nodes[s - 2]) && nodes[s - 2]?.type !== "heading";
    const all = textSlots(nodes);
    const apart = all.filter((s) => calm(s) && (source < 0 || s < source - 1 || s > source + 1));
    // A short piece may have no such place; the author picked this quote, so it still goes in.
    const slots = apart.length ? apart : all;
    if (slots.length) {
      const words = wordsBefore(nodes);
      const total = words[nodes.length] || 1;
      const cost = (s: number) => {
        // Not in the opening stretch, where it would crowd the start of the piece.
        const early = words[s] < total * 0.15 ? total : 0;
        if (source < 0) return Math.abs(words[s] - total / 2) + early;
        const after = s > source;
        const gap = after ? words[s] - words[source + 1] : words[source] - words[s];
        return Math.abs(gap - 150) + (after ? 0 : 25) + early;
      };
      const pick = [...slots].sort((a, b) => cost(a) - cost(b))[0];
      nodes.splice(pick, 0, { type: "pullQuote", attrs: { attribution: "" }, content: [{ type: "text", text: quote }] });
    }
  }

  return { doc: { type: "doc", content: nodes.length ? nodes : [{ type: "paragraph" }] }, cover };
}

/* ------------------------------------------------------------------------ */
/* plain text → doc                                                         */
/* ------------------------------------------------------------------------ */

/** Inline Markdown-ish marks: **bold**, *italic* / _italic_, [text](https://…). */
function parseInline(text: string): JSONContent[] {
  const out: JSONContent[] = [];
  // Link addresses may hold one level of brackets ("…/Mercury_(planet)") without losing the ")".
  const re = /\*\*([^*]+)\*\*|(?<![\w*])\*([^*\s][^*]*?)\*(?![\w*])|(?<![\w])_([^_\s][^_]*?)_(?![\w])|\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ type: "text", text: text.slice(last, m.index) });
    if (m[1]) out.push({ type: "text", text: m[1], marks: [{ type: "bold" }] });
    else if (m[2] || m[3]) out.push({ type: "text", text: m[2] ?? m[3], marks: [{ type: "italic" }] });
    else if (m[4]) out.push({ type: "text", text: m[4], marks: [{ type: "link", attrs: { href: m[5] } }] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

function linesToInline(lines: string[]): JSONContent[] {
  const out: JSONContent[] = [];
  lines.forEach((line, i) => {
    if (i) out.push({ type: "hardBreak" });
    out.push(...parseInline(line));
  });
  return out.filter((n) => n.type !== "text" || n.text);
}

function paragraph(lines: string[]): JSONContent {
  return { type: "paragraph", content: linesToInline(lines) };
}

const RULE_RE = /^(-{3,}|\*{3,}|_{3,}|\* \* \*)$/;
const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const QUOTE_RE = /^>\s?/;
const BULLET_RE = /^[-*•]\s+/;
const NUMBER_RE = /^(\d+)[.)]\s+/;

function lineKind(line: string): "quote" | "bullet" | "number" | null {
  if (QUOTE_RE.test(line)) return "quote";
  if (BULLET_RE.test(line) && !RULE_RE.test(line)) return "bullet";
  if (NUMBER_RE.test(line)) return "number";
  return null;
}

/**
 * Lines that make a numbered list: the numbers count up by one, so the list
 * shows exactly the numbers the author typed. A single line only when it is
 * "1.", so a line like "1984. That was the year." keeps its number as text.
 */
function isNumberedList(lines: string[]): boolean {
  const numbers = lines.map((l) => Number(l.match(NUMBER_RE)?.[1] ?? NaN));
  if (numbers.some((n) => !Number.isSafeInteger(n))) return false;
  if (lines.length === 1) return numbers[0] === 1;
  return numbers.every((n, i) => n === numbers[0] + i);
}

/** Text without blank lines is read line by line, but runs of quote or list lines stay together. */
function lineChunks(text: string): string[] {
  const chunks: string[] = [];
  let previous = null as { kind: NonNullable<ReturnType<typeof lineKind>>; line: string } | null;
  for (const line of text.split("\n")) {
    const kind = lineKind(line.trim());
    // Numbered lines join only when they count on from the line before ("1984." then "2001." don't).
    const joins = kind && kind === previous?.kind && (kind !== "number" || isNumberedList([previous.line, line.trim()]));
    if (joins) chunks[chunks.length - 1] += `\n${line}`;
    else chunks.push(line);
    previous = kind ? { kind, line: line.trim() } : null;
  }
  return chunks;
}

function headingFrom(match: RegExpMatchArray): JSONContent {
  // The page title is set separately, so `#` and `##` both make a section heading.
  return { type: "heading", attrs: { level: Math.min(4, Math.max(2, match[1].length)) }, content: parseInline(match[2].replace(/\s+#+$/, "")) };
}

/**
 * Turns pasted plain text into a document. Blank lines separate paragraphs;
 * single line breaks are kept as line breaks. Understands a little Markdown:
 * `#`/`##` headings, `>` quotes, `-`/`1.` lists, `---` dividers and
 * `[image]` placeholder lines. Text without any blank lines is read one
 * paragraph per line (list and quote lines stay together). Nothing is
 * reworded: a numbered list is only made when it would show the same numbers.
 */
export function textToDoc(input: string): JSONContent {
  const text = input.replace(/\r\n?/g, "\n").replace(/ /g, " ").trim();
  if (!text) return { type: "doc", content: [{ type: "paragraph" }] };
  const hasBlankLines = /\n[ \t]*\n/.test(text);
  const chunks = hasBlankLines ? text.split(/\n[ \t]*\n+/) : lineChunks(text);
  const content: JSONContent[] = [];

  for (const chunk of chunks) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    if (lines.length === 1 && RULE_RE.test(lines[0])) {
      content.push({ type: "horizontalRule" });
      continue;
    }
    if (lines.every((l) => QUOTE_RE.test(l))) {
      content.push({ type: "blockquote", content: [paragraph(lines.map((l) => l.replace(QUOTE_RE, "")))] });
      continue;
    }
    if (lines.every((l) => lineKind(l) === "bullet")) {
      content.push({ type: "bulletList", content: lines.map((l) => ({ type: "listItem", content: [paragraph([l.replace(BULLET_RE, "")])] })) });
      continue;
    }
    if (isNumberedList(lines)) {
      content.push({
        type: "orderedList",
        attrs: { start: Number(lines[0].match(NUMBER_RE)![1]) },
        content: lines.map((l) => ({ type: "listItem", content: [paragraph([l.replace(NUMBER_RE, "")])] })),
      });
      continue;
    }
    // Subheading and placeholder lines stand on their own, even inside a block of text.
    let buffer: string[] = [];
    const flush = () => {
      if (buffer.length) content.push(paragraph(buffer));
      buffer = [];
    };
    for (const line of lines) {
      const heading = line.match(HEADING_RE);
      if (heading) {
        flush();
        content.push(headingFrom(heading));
      } else if (MARKER_RE.test(line)) {
        flush();
        content.push({ type: "paragraph", content: [{ type: "text", text: line }] });
      } else buffer.push(line);
    }
    flush();
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

/** True when the document has no text and no media. */
export function isEmptyDoc(doc: JSONContent | null | undefined): boolean {
  return !(doc?.content ?? []).some((n) => (kindOf(n) ? blockText(n).trim() : n.type !== "paragraph"));
}
