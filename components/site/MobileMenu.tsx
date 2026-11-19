"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavLink } from "@/lib/public/site";
import { SOCIAL_LABELS, type SocialSettings } from "@/lib/settings/schema";

export function MobileMenu({ nav, siteName, social }: { nav: NavLink[]; siteName: string; social: SocialSettings["links"] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [prevPath, setPrevPath] = useState(pathname);

  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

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
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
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
                    <Link href={link.href} className="flex items-baseline justify-between py-4">
                      <span className="headline text-[2rem]">{link.label}</span>
                      <span className="meta">{String(i + 1).padStart(2, "0")}</span>
                    </Link>
                  </motion.li>
                ))}
              </ul>
              <Link href="/search" className="label mt-6 inline-flex items-center gap-2">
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
