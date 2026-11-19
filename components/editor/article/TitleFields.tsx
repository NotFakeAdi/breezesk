"use client";

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";
import { cx } from "@/components/admin/ui";

/** Textarea that grows with its content (no inner scrollbar). */
const AutoTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }>(
  function AutoTextarea({ className, value, ...rest }, ref) {
    const inner = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => inner.current as HTMLTextAreaElement);

    useLayoutEffect(() => {
      const el = inner.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }, [value]);

    useEffect(() => {
      const el = inner.current;
      if (!el) return;
      const observer = new ResizeObserver(() => {
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
      });
      observer.observe(el.parentElement ?? el);
      return () => observer.disconnect();
    }, []);

    return <textarea ref={inner} rows={1} value={value} className={cx("block w-full resize-none overflow-hidden", className)} {...rest} />;
  },
);

/** Headline and standfirst, styled like the published article header. */
export function TitleFields({
  title,
  excerpt,
  onTitle,
  onExcerpt,
  onExitDown,
  titleInvalid,
}: {
  title: string;
  excerpt: string;
  onTitle: (value: string) => void;
  onExcerpt: (value: string) => void;
  /** Move focus into the body. */
  onExitDown: () => void;
  titleInvalid?: boolean;
}) {
  const excerptRef = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="mx-auto max-w-[var(--measure)]">
      <AutoTextarea
        id="bsk-title"
        aria-label="Headline"
        aria-invalid={titleInvalid || undefined}
        placeholder="Headline"
        maxLength={300}
        value={title}
        onChange={(e) => onTitle(e.target.value.replace(/[\r\n]+/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            excerptRef.current?.focus();
          }
        }}
        className={cx(
          "headline bg-transparent text-[2.25rem] text-ink placeholder:text-muted/45 focus:outline-none sm:text-[3rem] md:text-[3.5rem]",
          titleInvalid && "placeholder:text-danger/60",
        )}
      />
      <AutoTextarea
        ref={excerptRef}
        aria-label="Standfirst"
        placeholder="Standfirst — a sentence or two that sets up the piece"
        maxLength={600}
        value={excerpt}
        onChange={(e) => onExcerpt(e.target.value.replace(/[\r\n]+/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || (e.key === "ArrowDown" && e.currentTarget.selectionStart === e.currentTarget.value.length)) {
            e.preventDefault();
            onExitDown();
          }
        }}
        className="mt-5 bg-transparent font-serif text-[1.25rem] leading-snug text-ink-2 placeholder:text-muted/45 focus:outline-none sm:text-[1.4rem]"
      />
      {excerpt.length > 500 ? <p className="meta mt-1 text-right normal-case">{excerpt.length}/600</p> : null}
      <div aria-hidden className="mb-10 mt-8 h-px w-16 bg-ink" />
    </div>
  );
}
