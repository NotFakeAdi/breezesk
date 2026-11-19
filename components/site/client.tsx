"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { TocItem } from "@/lib/content/toc";

/** Fades content up the first time it scrolls into view. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.8, delay, ease: [0.2, 0.7, 0.1, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Hairline reading-progress indicator under the header. */
export function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className="fixed inset-x-0 top-14 z-40 h-[2px] origin-left bg-accent md:top-16"
    />
  );
}

/** Sticky table of contents that highlights the section being read. */
export function TableOfContents({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const headings = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (!headings.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -70% 0px" },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label="In this article">
      <p className="label mb-4 text-ink">In this article</p>
      <ol className="space-y-1 border-l border-rule-soft">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? "location" : undefined}
              className={`-ml-px block border-l py-1 text-[0.8125rem] leading-snug transition-colors ${
                item.level > 2 ? "pl-7" : "pl-4"
              } ${active === item.id ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Copy-link button (share links themselves are plain anchors). */
export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="label hover:text-accent"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link", url);
        }
      }}
    >
      <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
    </button>
  );
}

/** Native share sheet on devices that support it. */
export function NativeShareButton({ url, title }: { url: string; title: string }) {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection after hydration
    setSupported(typeof navigator !== "undefined" && "share" in navigator);
  }, []);
  if (!supported) return null;
  return (
    <button type="button" className="label hover:text-accent" onClick={() => navigator.share({ url, title }).catch(() => {})}>
      Share…
    </button>
  );
}

/**
 * Cookieless page-view beacon. Sends the path (and, on the first page of a
 * visit, the referring host) — no identifiers, no cookies, no IP storage.
 * Repeat views of the same page within a browser session are not counted.
 */
export function PageViewBeacon() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || navigator.webdriver) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(sessionStorage.getItem("bsk:seen") || "[]");
    } catch {
      seen = [];
    }
    if (seen.includes(pathname)) return;
    let referrer: string | undefined;
    try {
      if (!sessionStorage.getItem("bsk:landed") && document.referrer) {
        const host = new URL(document.referrer).hostname;
        if (host && host !== location.hostname) referrer = host;
      }
      sessionStorage.setItem("bsk:landed", "1");
      sessionStorage.setItem("bsk:seen", JSON.stringify([...seen, pathname].slice(-200)));
    } catch {
      /* storage unavailable: still count the view */
    }
    const body = JSON.stringify({ path: pathname, referrer });
    if (!navigator.sendBeacon?.("/api/v", new Blob([body], { type: "application/json" }))) {
      fetch("/api/v", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [pathname]);
  return null;
}
