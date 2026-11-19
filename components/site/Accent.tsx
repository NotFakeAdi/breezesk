import type { CSSProperties, ReactNode } from "react";

const MARKED = /(\*[^*\n]+\*)/g;

/** Renders text, setting any *asterisked* phrase in shades of the accent colour. */
export function Accent({ text }: { text: string }): ReactNode {
  return text.split(MARKED).map((part, i) =>
    part.length > 2 && part.startsWith("*") && part.endsWith("*") ? (
      <span key={i} className="accent-fade">
        {part.slice(1, -1)}
      </span>
    ) : (
      part
    ),
  );
}

/**
 * The hero headline: each word rises into place in turn (pure CSS, so the
 * text is in the HTML and readable before or without JavaScript). *Asterisked*
 * words are set in shades of the accent.
 */
export function RisingHeadline({ text }: { text: string }): ReactNode {
  let index = 0;
  return text
    .split(MARKED)
    .filter(Boolean)
    .flatMap((part, p) => {
      const accent = part.length > 2 && part.startsWith("*") && part.endsWith("*");
      return (accent ? part.slice(1, -1) : part).split(/(\s+)/).map((word, w) => {
        if (!word) return null;
        if (/^\s+$/.test(word)) return " ";
        const i = index++;
        return (
          <span key={`${p}-${w}`} className="word-mask">
            <span className={accent ? "word-rise accent-fade" : "word-rise"} style={{ "--i": i } as CSSProperties}>
              {word}
            </span>
          </span>
        );
      });
    });
}

/** The same text without highlight markers (for titles, alt text, metadata). */
export function plainText(text: string): string {
  return text.replace(MARKED, (m) => m.slice(1, -1));
}
