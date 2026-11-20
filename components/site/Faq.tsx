import type { FaqItem } from "@/lib/settings/schema";
import { TwoTone } from "./TwoTone";

/**
 * Questions and answers as a native accordion (<details>): works without
 * JavaScript, keyboard-accessible, and opening one closes the others.
 */
export function Faq({ title, items, id = "questions" }: { title: string; items: FaqItem[]; id?: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-8 border-t border-ink pt-6 md:grid-cols-12 md:gap-10">
      <div className="md:col-span-4">
        <TwoTone
          id={`${id}-title`}
          text={title || "Questions, answered."}
          className="headline text-[2.25rem] leading-[1.02] md:sticky md:top-24 md:text-5xl"
        />
      </div>
      <div className="border-t border-ink md:col-span-8 md:border-t-0">
        {items.map((item, i) => (
          <details key={i} name={id} className="scroll-reveal group border-b border-rule-soft">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 marker:hidden md:py-6 [&::-webkit-details-marker]:hidden">
              <span className="flex gap-4">
                <span aria-hidden className="meta tabular mt-[0.45em] shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="voice-title text-[1.25rem] leading-snug text-ink transition-colors group-hover:text-accent md:text-[1.5rem]">
                  {item.question}
                </span>
              </span>
              <span aria-hidden className="relative mt-[0.55em] size-3.5 shrink-0 transition-transform duration-300 group-open:rotate-45">
                <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ink" />
                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink" />
              </span>
            </summary>
            <div className="space-y-3 pb-7 pl-9 pr-8 text-[1.0625rem] leading-relaxed text-ink-2 md:pr-12">
              {item.answer
                .split(/\n\s*\n/)
                .map((p) => p.trim())
                .filter(Boolean)
                .map((p, j) => (
                  <p key={j} className="whitespace-pre-line">
                    {p}
                  </p>
                ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
