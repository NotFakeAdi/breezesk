"use client";

/* eslint-disable @next/next/no-img-element -- YouTube poster is a remote thumbnail loaded on demand */
import { useLayoutEffect, useRef, useState } from "react";
import { embedFrameSrc, embedThumbnail, PROVIDER_LABEL } from "@/lib/content/embeds";
import type { EmbedProvider } from "@/lib/content/types";

/**
 * Click-to-load embed. Nothing from the third party loads (no iframe, no
 * tracking) until the reader asks for it, which keeps articles fast and
 * private by default.
 */
export function LiteEmbed({
  provider,
  embedId,
  interval,
  title,
}: {
  provider: EmbedProvider;
  embedId: string;
  interval: string;
  title?: string;
}) {
  const [active, setActive] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  // Cache Components keeps a page the reader leaves mounted but hidden (React
  // <Activity>): state survives, effects are torn down. Go back to the poster
  // then, so a playing video does not carry on, unseen, on the page they left.
  // A state update inside a hidden Activity only renders at idle priority, so
  // the frame is also blanked right away to stop the sound now.
  useLayoutEffect(() => {
    const box = boxRef.current;
    return () => {
      box?.querySelector("iframe")?.setAttribute("src", "about:blank");
      setActive(false);
    };
  }, []);
  const src = embedFrameSrc(provider, embedId, interval);
  const thumb = embedThumbnail(provider, embedId);
  const isChart = provider === "tradingview";
  const label = isChart ? `${embedId} · ${interval === "D" ? "1D" : interval === "W" ? "1W" : interval === "M" ? "1M" : `${interval}m`}` : title || `${PROVIDER_LABEL[provider]} video`;
  if (!src) return null;

  return (
    <div ref={boxRef} className={`relative w-full overflow-hidden bg-ink ${isChart ? "aspect-[4/3] sm:aspect-[16/9]" : "aspect-video"}`}>
      {active ? (
        <iframe
          src={src}
          title={title || `${PROVIDER_LABEL[provider]} embed`}
          className="absolute inset-0 size-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        />
      ) : (
        <button
          type="button"
          onClick={() => setActive(true)}
          className="group absolute inset-0 flex size-full items-center justify-center text-paper"
          aria-label={isChart ? `Load interactive ${embedId} chart from TradingView` : `Play video: ${label}`}
        >
          {thumb ? (
            <img src={thumb} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-70 transition-opacity duration-500 group-hover:opacity-55" />
          ) : (
            <span aria-hidden className="absolute inset-0 bg-[linear-gradient(transparent_calc(100%-1px),rgba(255,255,255,0.08)_1px),linear-gradient(90deg,transparent_calc(100%-1px),rgba(255,255,255,0.08)_1px)] bg-[size:48px_48px]" />
          )}
          <span className="relative flex flex-col items-center gap-3 text-center">
            <span className="flex size-16 items-center justify-center rounded-full border border-paper/80 transition-transform duration-500 group-hover:scale-105">
              {isChart ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                  <path d="M3 17l5-6 4 4 8-9" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M7 4.5v15l13-7.5z" />
                </svg>
              )}
            </span>
            <span className="label">{isChart ? "Load interactive chart" : "Play video"}</span>
            <span className="font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-paper/70">
              {PROVIDER_LABEL[provider]} · {label}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
