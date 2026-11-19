"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/components/admin/ui";
import { Icon } from "../../icons";

const TABS = [
  { id: "post", label: "Post" },
  { id: "seo", label: "SEO" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/**
 * Article settings. A sticky column on large screens (collapsible) and a
 * slide-in drawer on smaller ones — one DOM instance, styled per breakpoint.
 */
export function Sidebar({
  desktopOpen,
  drawerOpen,
  onCloseDrawer,
  post,
  seo,
}: {
  desktopOpen: boolean;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  post: ReactNode;
  seo: ReactNode;
}) {
  const [tab, setTab] = useState<TabId>("post");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    // Move focus into the drawer, and give it back to whatever opened it on close.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => opener?.focus();
  }, [drawerOpen]);

  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`bsk-tab-${next.id}`)?.focus();
  }

  return (
    <>
      {drawerOpen ? (
        <div aria-hidden className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={onCloseDrawer} />
      ) : null}
      <aside
        aria-label="Article settings"
        onKeyDown={(e) => {
          if (e.key === "Escape" && drawerOpen) {
            e.stopPropagation();
            onCloseDrawer();
          }
        }}
        className={cx(
          "flex flex-col border-l border-rule-soft bg-paper",
          // Drawer (below lg)
          "fixed inset-y-0 right-0 z-50 w-[min(24rem,100%)] transition-transform duration-200",
          drawerOpen ? "translate-x-0" : "invisible translate-x-full",
          // Column (lg and up)
          "lg:visible lg:sticky lg:top-[calc(6.25rem+2px)] lg:z-auto lg:h-[calc(100dvh-6.25rem-2px)] lg:w-[22rem] lg:shrink-0 lg:translate-x-0 lg:transition-none",
          desktopOpen ? "lg:flex" : "lg:hidden",
        )}
      >
        <div className="flex h-12 shrink-0 items-stretch border-b border-rule-soft">
          <div role="tablist" aria-label="Settings sections" className="flex flex-1 items-stretch">
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`bsk-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`bsk-panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={onTabKeyDown}
                className={cx(
                  "label relative px-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                  tab === t.id ? "text-ink after:absolute after:inset-x-5 after:bottom-[-1px] after:h-px after:bg-ink" : "text-muted hover:text-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close settings"
            className="flex w-12 items-center justify-center text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent lg:hidden"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6">
          <div id="bsk-panel-post" role="tabpanel" aria-labelledby="bsk-tab-post" hidden={tab !== "post"}>
            {post}
          </div>
          <div id="bsk-panel-seo" role="tabpanel" aria-labelledby="bsk-tab-seo" hidden={tab !== "seo"}>
            {seo}
          </div>
        </div>
      </aside>
    </>
  );
}
