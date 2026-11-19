import type { Attributes } from "@tiptap/core";

/**
 * Atom nodes serialise all their attributes as one JSON `data-attrs` value
 * (see each node's renderHTML). This keeps copy/paste between editors lossless
 * without hand-writing a parse rule per attribute.
 */
export function jsonAttributes(defaults: Record<string, unknown>): Attributes {
  const out: Attributes = {};
  for (const [key, fallback] of Object.entries(defaults)) {
    out[key] = {
      default: fallback,
      parseHTML: (element: HTMLElement) => {
        try {
          const all = JSON.parse(element.getAttribute("data-attrs") ?? "{}") as Record<string, unknown>;
          return key in all ? all[key] : fallback;
        } catch {
          return fallback;
        }
      },
      renderHTML: () => ({}),
    };
  }
  return out;
}

export function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}
