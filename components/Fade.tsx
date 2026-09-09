"use client";

import { useEffect, useRef } from "react";

type Tag = "div" | "li" | "tr" | "span" | "article" | "section";

/**
 * The only motion on the site: a single opacity fade on first entry into view.
 *
 * Polymorphic via `as` because a wrapper <div> is not legal everywhere — inside
 * a <tbody> it has to *be* the <tr>, or the markup is invalid and hydration
 * fails outright.
 */
export default function Fade({
  children,
  delay = 0,
  className = "",
  style,
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
  as?: Tag;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          window.setTimeout(() => el.setAttribute("data-shown", "true"), delay);
          io.unobserve(e.target);
        }
      },
      { threshold: 0.1 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [delay]);

  const Component = as as React.ElementType;

  return (
    <Component
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      data-fade
      className={className}
      style={style}
    >
      {children}
    </Component>
  );
}
