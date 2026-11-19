import type { ReactNode } from "react";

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

/** The same text without highlight markers (for titles, alt text, metadata). */
export function plainText(text: string): string {
  return text.replace(MARKED, (m) => m.slice(1, -1));
}
