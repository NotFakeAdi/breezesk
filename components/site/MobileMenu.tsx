"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { isTradingJournal, JournalMark } from "./NavLinks";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavLink } from "@/lib/public/site";
import { SOCIAL_LABELS, type SocialSettings } from "@/lib/settings/schema";

export function MobileMenu({ nav, siteName, social }: { nav: NavLink[]; siteName: string; social: SocialSettings["links"] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [prevPath, setPrevPath] = useState(pathname);

  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }

  // Disclosure pattern: the toggle (aria-expanded) stays the control, and since the
  // open panel covers the page, Tab cycles between the toggle and the panel's links.
  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const toggle = buttonRef.current;
    menu?.querySelector<HTMLElement>("a[href]")?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !menu || !toggle) return;
      const items = [toggle, ...menu.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === -1 || at === items.length - 1 ? 0 : at + 1;
      e.preventDefault();
      items[next].focus();
    };
    // The panel is lg:hidden: rotating a tablet past the breakpoint hides it, so close it
    // (which also releases the scroll lock below).
    const wide = window.matchMedia("(min-width: 64rem)");
    const onWide = () => {
      if (wide.matches) setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      document.documentElement.style.overflow = "";
      // Hand focus back to the toggle, unless the reader has deliberately moved it elsewhere.
      const active = document.activeElement;
      if (!active || active === document.body || menu?.contains(active)) toggle?.focus();
    };
  }, [open]);

  const close = () => setOpen(false);

  const links: NavLink[] = [...nav, { label: "Archive", href: "/archive" }, { label: "About", href: "/about" }].filter(
    (l, i, all) => all.findIndex((x) => x.href === l.href) === i,
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="label inline-flex h-9 items-center gap-2 px-2 lg:hidden"
      >
        <span>{open ? "Close" : "Menu"}</span>
        <span aria-hidden className="relative block h-2.5 w-4">
          <span className={`absolute left-0 h-px w-4 bg-ink transition-transform duration-300 ${open ? "top-1/2 rotate-45" : "top-0"}`} />
          <span className={`absolute left-0 h-px w-4 bg-ink transition-transform duration-300 ${open ? "top-1/2 -rotate-45" : "bottom-0"}`} />
        </span>
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            ref={menuRef}
            id="mobile-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 bottom-0 top-14 z-50 overflow-y-auto bg-paper md:top-16 lg:hidden"
          >
            <nav className="container-page flex min-h-full flex-col py-6" aria-label="Mobile">
              <ul className="border-t border-ink">
                {links.map((link, i) => (
                  <motion.li
                    key={link.href + link.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.03 * i, duration: 0.35, ease: [0.2, 0.7, 0.1, 1] }}
                    className="border-b border-rule-soft"
                  >
                    <Link href={link.href} onClick={close} className="flex items-baseline justify-between py-4">
                      <span
                        className={`headline text-[2rem] ${isTradingJournal(link.href) ? "inline-flex items-center gap-3 border border-ink bg-accent px-3 py-1 text-white shadow-[3px_3px_0_0_rgb(17_17_16)]" : ""}`}
                      >
                        {isTradingJournal(link.href) ? <JournalMark /> : null}
                        {link.label}
                      </span>
                      <span className="meta">{String(i + 1).padStart(2, "0")}</span>
                    </Link>
                  </motion.li>
                ))}
              </ul>
              <Link href="/search" onClick={close} className="label mt-6 inline-flex items-center gap-2">
                Search {siteName} →
              </Link>
              {social.length ? (
                <ul className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-10">
                  {social.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer me" className="label text-muted hover:text-ink">
                        {SOCIAL_LABELS[s.platform]}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
