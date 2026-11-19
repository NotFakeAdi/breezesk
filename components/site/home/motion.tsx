"use client";

import { animate, motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
/** False during the server render and hydration, true afterwards. */
function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/* ------------------------------------------------------------------ */
/*  Topic tape                                                         */
/* ------------------------------------------------------------------ */

export type TapeItem = { href: string; label: string; count: number; kind: "section" | "tag" };

/** Below this many items a row is repeated so the loop never shows a gap. */
const MIN_ROW = 14;

/**
 * A slow, looping ribbon of topics, like a market tape. It pauses on hover,
 * on keyboard focus and with the Pause button, and stands still (scrollable)
 * for readers who prefer reduced motion.
 */
export function Tape({ items, label }: { items: TapeItem[]; label: string }) {
  const [paused, setPaused] = useState(false);
  const repeats = Math.max(1, Math.ceil(MIN_ROW / items.length));
  const row = Array.from({ length: repeats }, () => items).flat();
  const seconds = Math.max(28, row.length * 3.2);

  const renderRow = (copy: number) => (
    <ul className="tape-row" aria-hidden={copy > 0 || undefined}>
      {row.map((item, i) => {
        const hidden = copy > 0 || i >= items.length;
        return (
          <li key={`${item.href}-${i}`} className="flex shrink-0 items-center" data-repeat={i >= items.length || undefined}>
            <Link
              href={item.href}
              tabIndex={hidden ? -1 : undefined}
              aria-hidden={hidden || undefined}
              className="group flex items-baseline gap-1.5 px-5 py-3 font-mono text-[0.75rem] uppercase tracking-[0.06em] text-ink"
            >
              {item.kind === "tag" ? <span className="text-muted">#</span> : null}
              <span className="transition-colors group-hover:text-accent">{item.label}</span>
              {item.count > 0 ? <sup className="tabular text-[0.625rem] text-muted">{item.count}</sup> : null}
            </Link>
            <span aria-hidden className="size-1.5 shrink-0 bg-accent" />
          </li>
        );
      })}
    </ul>
  );

  return (
    <section aria-label={label} className="tape container-page" data-paused={paused || undefined}>
      <div className="flex items-stretch border-y border-ink">
        <p className="label hidden shrink-0 items-center border-r border-ink pr-5 text-ink sm:flex">{label}</p>
        <div className="tape-viewport min-w-0 flex-1">
          <div className="tape-track" style={{ ["--tape-duration" as string]: `${seconds}s` }}>
            {renderRow(0)}
            {renderRow(1)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="label shrink-0 border-l border-ink pl-4 text-ink-2 hover:text-ink motion-reduce:hidden"
        >
          {paused ? "Play" : "Pause"}
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Statement                                                          */
/* ------------------------------------------------------------------ */

/**
 * A large sentence whose words fill in from grey to ink as it scrolls
 * through the viewport. Server-rendered (and reduced-motion) text is plain ink.
 */
export function ScrollFillText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const hydrated = useHydrated();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.88", "end 0.5"] });
  const words = text.split(/\s+/).filter(Boolean);
  const animated = hydrated && !reduce;

  return (
    <p ref={ref} className={className}>
      {animated
        ? words.map((word, i) => (
            <Word key={i} progress={scrollYProgress} from={i / words.length} to={(i + 1) / words.length}>
              {word}
            </Word>
          ))
        : text}
    </p>
  );
}

function Word({ children, progress, from, to }: { children: string; progress: MotionValue<number>; from: number; to: number }) {
  const opacity = useTransform(progress, [from, to], [0.16, 1]);
  return (
    <>
      <motion.span style={{ opacity }}>{children}</motion.span>{" "}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Count-up figure                                                    */
/* ------------------------------------------------------------------ */

const formatter = new Intl.NumberFormat("en-GB");

/**
 * Counts up to `value` the first time it scrolls into view. The final figure
 * is what the server renders and what assistive technology reads.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!inView || reduce || !el || value <= 0) return;
    const controls = animate(0, value, {
      duration: Math.min(2.2, 0.9 + Math.log10(value + 1) * 0.3),
      ease: [0.2, 0.7, 0.1, 1],
      onUpdate: (v) => {
        el.textContent = formatter.format(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [inView, reduce, value]);

  return (
    <span className={className}>
      <span className="sr-only">{formatter.format(value)}</span>
      <span ref={ref} aria-hidden className="tabular">
        {formatter.format(value)}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Copy field                                                         */
/* ------------------------------------------------------------------ */

/** A read-only address with a one-click Copy button (used for the RSS feed). */
export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy this address", value);
    }
  }

  return (
    <div className="flex items-stretch border border-paper/25 bg-paper/[0.04]">
      <span aria-hidden className="grid shrink-0 place-items-center border-r border-paper/25 px-3 text-paper/55">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="19" r="2.2" />
          <path d="M3 10.5v3a7.5 7.5 0 0 1 7.5 7.5h3A10.5 10.5 0 0 0 3 10.5Zm0-6v3A13.5 13.5 0 0 1 16.5 21h3A16.5 16.5 0 0 0 3 4.5Z" />
        </svg>
      </span>
      <input
        readOnly
        value={value}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
        className="min-w-0 flex-1 bg-transparent px-3 py-3 font-mono text-[0.8125rem] text-paper outline-none"
      />
      <button
        type="button"
        onClick={copy}
        className="label shrink-0 bg-paper px-4 text-ink transition-colors hover:bg-accent hover:text-paper"
      >
        <span aria-live="polite">{copied ? "Copied ✓" : "Copy"}</span>
      </button>
    </div>
  );
}
