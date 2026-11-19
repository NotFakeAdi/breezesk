"use client";

import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

/**
 * Keyboard-operable action menu (WAI-ARIA menu button pattern).
 *  - Enter/Space/ArrowDown on the trigger opens it and focuses the first item
 *  - ArrowUp/ArrowDown/Home/End move between items; Escape closes and
 *    returns focus to the trigger; Tab or a click outside closes it
 * The list renders in a portal with fixed positioning so table overflow
 * never clips it.
 */

export type MenuEntry =
  | { kind: "link"; label: string; href: string; external?: boolean; hint?: string }
  | { kind: "action"; label: string; onSelect: () => void; tone?: "danger"; disabled?: boolean; hint?: string }
  | { kind: "separator" };

export function ActionMenu({
  label,
  entries,
  trigger,
  triggerClassName,
  align = "end",
}: {
  /** Accessible name of the trigger, e.g. "Actions for “My article”". */
  label: string;
  entries: MenuEntry[];
  trigger?: ReactNode;
  triggerClassName?: string;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef<"first" | "last">("first");
  const menuId = useId();

  const items = useCallback(
    () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []),
    [],
  );

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  // Position the menu next to the trigger and keep it there while open.
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!open || !trigger || !menu) return;
    const update = () =>
      computePosition(trigger, menu, {
        strategy: "fixed",
        placement: align === "end" ? "bottom-end" : "bottom-start",
        middleware: [offset(4), flip({ padding: 8 }), shift({ padding: 8 })],
      }).then(({ x, y }) => {
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
        menu.style.visibility = "visible";
      });
    const cleanup = autoUpdate(trigger, menu, update);
    const list = items();
    (focusFirst.current === "last" ? list[list.length - 1] : list[0])?.focus({ preventScroll: true });
    return cleanup;
  }, [open, align, items]);

  // Close on outside pointer down.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onMenuKeyDown(e: KeyboardEvent) {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        list[(index + 1) % list.length]?.focus();
        break;
      case "ArrowUp":
        e.preventDefault();
        list[(index - 1 + list.length) % list.length]?.focus();
        break;
      case "Home":
        e.preventDefault();
        list[0]?.focus();
        break;
      case "End":
        e.preventDefault();
        list[list.length - 1]?.focus();
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close(true);
        break;
      case "Tab":
        close(false);
        break;
      default:
        // Type-ahead: jump to the next item starting with the typed letter.
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const ch = e.key.toLowerCase();
          const start = index + 1;
          const match = [...list.slice(start), ...list.slice(0, start)].find((el) => el.textContent?.trim().toLowerCase().startsWith(ch));
          match?.focus();
        }
    }
  }

  const itemClass = (tone?: "danger", disabled?: boolean) =>
    cx(
      "flex w-full items-center justify-between gap-6 px-3 py-2 text-left text-sm outline-none transition-colors",
      disabled ? "cursor-not-allowed text-muted/60" : tone === "danger" ? "text-danger focus:bg-danger/5 hover:bg-danger/5" : "text-ink focus:bg-paper-2 hover:bg-paper-2",
    );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          focusFirst.current = "first";
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            focusFirst.current = e.key === "ArrowUp" ? "last" : "first";
            setOpen(true);
          }
        }}
        className={cx(
          "inline-flex size-8 items-center justify-center border border-transparent text-ink-2 transition-colors hover:border-rule-soft hover:text-ink aria-expanded:border-ink aria-expanded:text-ink",
          triggerClassName,
        )}
      >
        {trigger ?? (
          <span aria-hidden className="flex gap-[3px]">
            <span className="size-[3px] bg-current" />
            <span className="size-[3px] bg-current" />
            <span className="size-[3px] bg-current" />
          </span>
        )}
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              onKeyDown={onMenuKeyDown}
              style={{ position: "fixed", left: 0, top: 0, visibility: "hidden" }}
              className="z-[70] min-w-48 border border-ink bg-paper py-1 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.35)]"
            >
              {entries.map((entry, i) => {
                if (entry.kind === "separator") return <div key={`sep-${i}`} role="separator" className="my-1 h-px bg-rule-soft" />;
                if (entry.kind === "link") {
                  return (
                    <Link
                      key={entry.label}
                      href={entry.href}
                      role="menuitem"
                      tabIndex={-1}
                      className={itemClass()}
                      onClick={() => setOpen(false)}
                      {...(entry.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    >
                      <span>{entry.label}</span>
                      {entry.external ? (
                        <span aria-hidden className="text-xs text-muted">
                          ↗
                        </span>
                      ) : entry.hint ? (
                        <span className="meta normal-case">{entry.hint}</span>
                      ) : null}
                      {entry.external ? <span className="sr-only"> (opens in a new tab)</span> : null}
                    </Link>
                  );
                }
                return (
                  <button
                    key={entry.label}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={entry.disabled || undefined}
                    className={itemClass(entry.tone, entry.disabled)}
                    onClick={() => {
                      if (entry.disabled) return;
                      close(true);
                      entry.onSelect();
                    }}
                  >
                    <span>{entry.label}</span>
                    {entry.hint ? <span className="meta normal-case">{entry.hint}</span> : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
