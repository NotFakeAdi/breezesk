"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const EASE = [0.2, 0.7, 0.1, 1] as const;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * CMS frame: a sticky sidebar on large screens; a top bar with a slide-in
 * drawer below that. The drawer is a modal (focus trapped, Escape and the
 * backdrop close it, links inside close it on navigation).
 */
export function AdminFrame({
  brand,
  nav,
  account,
  children,
}: {
  brand: ReactNode;
  nav: ReactNode;
  account: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusables = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onDesktop = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onDesktop);
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <div className="min-h-dvh bg-paper text-ink lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a
        href="#cms-main"
        className="label sr-only z-[60] bg-ink px-3 py-2 text-paper focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-rule-soft lg:flex">
        <div className="border-b border-ink px-5 pb-4 pt-6">{brand}</div>
        <div className="flex-1 px-2 py-6">{nav}</div>
        <div className="border-t border-rule-soft px-5 py-4">{account}</div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-ink bg-paper px-4 sm:px-6 lg:hidden">
        {brand}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="cms-drawer"
          className="label -mr-2 flex h-10 items-center gap-2.5 px-2 text-ink"
        >
          <span aria-hidden className="flex w-4 flex-col gap-[3px]">
            <span className="h-px w-full bg-ink" />
            <span className="h-px w-full bg-ink" />
            <span className="h-px w-full bg-ink" />
          </span>
          Menu
        </button>
      </header>

      <AnimatePresence>
        {open ? (
          <div className="lg:hidden" key="drawer">
            <motion.div
              aria-hidden
              className="fixed inset-0 z-40 bg-ink/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={close}
            />
            <motion.div
              ref={panelRef}
              id="cms-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="CMS menu"
              className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,88vw)] flex-col overflow-y-auto border-r border-ink bg-paper"
              initial={reduceMotion ? { opacity: 0 } : { x: "-100%" }}
              animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { x: "-100%" }}
              transition={{ duration: 0.28, ease: EASE }}
              onClick={(e) => {
                if ((e.target as Element).closest("a[href]")) setOpen(false);
              }}
            >
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-ink px-4">
                {brand}
                <button type="button" onClick={close} className="label -mr-2 h-10 px-2 text-muted hover:text-ink">
                  Close
                </button>
              </div>
              <div className="flex-1 px-2 py-6">{nav}</div>
              <div className="border-t border-rule-soft px-5 py-4">{account}</div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <main id="cms-main" tabIndex={-1} className="min-w-0 focus:outline-none">
        <div className="mx-auto w-full max-w-[90rem] px-4 pb-20 pt-6 sm:px-6 md:px-8 lg:px-10 lg:pt-10 xl:px-14">{children}</div>
      </main>
    </div>
  );
}
