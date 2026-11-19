import { mergeAttributes } from "@tiptap/core";
import { Heading } from "@tiptap/extension-heading";

/**
 * Headings 1–4 rendered exactly like the public renderer: level n becomes an
 * <h{n+1}> (the page title is the only <h1>) carrying `data-level`, which is
 * what `.prose-bsk [data-level]` styles.
 */
export const BskHeading = Heading.extend({
  parseHTML() {
    return [
      {
        tag: "h1[data-level], h2[data-level], h3[data-level], h4[data-level], h5[data-level], h6[data-level]",
        priority: 60,
        getAttrs: (el: HTMLElement) => {
          const level = Number(el.getAttribute("data-level"));
          return level >= 1 && level <= 4 ? { level } : false;
        },
      },
      ...[1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { level: Math.min(n, 4) } })),
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    const level = Math.min(4, Math.max(1, Number(node.attrs.level) || 2));
    return [`h${level + 1}`, mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { "data-level": level }), 0];
  },
}).configure({ levels: [1, 2, 3, 4] });
