"use client";

import { autoUpdate, computePosition, flip, offset, shift, size } from "@floating-ui/dom";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "@/components/admin/ui";

/**
 * Accessible dropdown menu (menu button pattern). The menu is portalled and
 * positioned with Floating UI so it is never clipped by scrolling toolbars.
 */

/** Enabled, visible menu items (items can be hidden responsively with CSS). */
function menuItems(menu: HTMLElement | null): HTMLElement[] {
  return Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []).filter(
    (el) => el.getClientRects().length > 0,
  );
}

const MenuContext = createContext<{ close: (restoreFocus?: boolean) => void }>({ close: () => {} });

export function MenuButton({
  label,
  button,
  children,
  className,
  menuClassName,
  placement = "bottom-end",
  disabled,
  title,
}: {
  /** Accessible name of the trigger. */
  label: string;
  /** Visible trigger content. */
  button: ReactNode;
  children: ReactNode;
  className?: string;
  menuClassName?: string;
  placement?: "bottom-end" | "bottom-start";
  disabled?: boolean;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    let focused = false;
    const stop = autoUpdate(trigger, menu, () => {
      void computePosition(trigger, menu, {
        strategy: "fixed",
        placement,
        middleware: [
          offset(4),
          flip({ padding: 8 }),
          shift({ padding: 8 }),
          size({
            padding: 8,
            apply({ availableHeight, elements }) {
              elements.floating.style.maxHeight = `${Math.max(180, Math.floor(availableHeight))}px`;
            },
          }),
        ],
      }).then(({ x, y }) => {
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
        menu.style.visibility = "visible";
        if (!focused) {
          // Focus only once the menu is visible (hidden elements cannot take focus).
          focused = true;
          menuItems(menu)[0]?.focus();
        }
      });
    });
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menu.contains(target) && !trigger.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      stop();
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, placement]);

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const items = menuItems(menuRef.current);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        title={title ?? label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={className}
      >
        {button}
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={id}
              role="menu"
              aria-label={label}
              onKeyDown={onMenuKeyDown}
              style={{ position: "fixed", left: 0, top: 0, visibility: "hidden" }}
              className={cx(
                "z-[70] min-w-48 overflow-y-auto overflow-x-hidden border border-ink bg-paper py-1 text-ink shadow-[0_10px_30px_-14px_rgba(0,0,0,0.35)]",
                menuClassName,
              )}
            >
              <MenuContext.Provider value={{ close }}>{children}</MenuContext.Provider>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function MenuItem({
  children,
  onSelect,
  disabled,
  danger,
  hint,
  description,
  icon,
}: {
  children: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** Short right-aligned text (e.g. a shortcut). */
  hint?: ReactNode;
  /** Secondary line under the label. */
  description?: ReactNode;
  icon?: ReactNode;
}) {
  const { close } = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      onClick={() => {
        close();
        onSelect();
      }}
      className={cx(
        "group flex w-full items-center gap-3 px-3 py-2 text-left font-sans text-sm outline-none transition-colors",
        "hover:bg-paper-2 focus:bg-ink focus:text-paper disabled:cursor-not-allowed disabled:opacity-40",
        danger ? "text-danger" : "text-ink",
      )}
    >
      {icon ? <span className="flex size-4 shrink-0 items-center justify-center text-muted group-focus:text-paper/70">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{children}</span>
        {description ? <span className="block truncate text-xs text-muted group-focus:text-paper/70">{description}</span> : null}
      </span>
      {hint ? <span className="meta shrink-0 normal-case group-focus:text-paper/70">{hint}</span> : null}
    </button>
  );
}

export function MenuLink({ children, href, icon }: { children: ReactNode; href: string; icon?: ReactNode }) {
  const { close } = useContext(MenuContext);
  return (
    <a
      role="menuitem"
      tabIndex={-1}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => close(false)}
      className="group flex w-full items-center gap-3 px-3 py-2 text-left font-sans text-sm text-ink outline-none hover:bg-paper-2 focus:bg-ink focus:text-paper"
    >
      {icon ? <span className="flex size-4 shrink-0 items-center justify-center text-muted">{icon}</span> : null}
      <span className="min-w-0 flex-1">{children}</span>
    </a>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-rule-soft" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="label px-3 pb-1 pt-2 text-muted">{children}</div>;
}
