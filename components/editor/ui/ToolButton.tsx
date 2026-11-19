"use client";

import type { ReactNode } from "react";
import { cx } from "@/components/admin/ui";

/**
 * Square, hairline toolbar button. `onMouseDown` is prevented so clicking a
 * button never steals the editor's selection; keyboard users still get a
 * normal focusable button.
 */
export function ToolButton({
  label,
  shortcut,
  active,
  disabled,
  onClick,
  children,
  className,
  toggle = true,
}: {
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  /** Toggle buttons expose aria-pressed; plain actions (undo, insert) do not. */
  toggle?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={toggle ? !!active : undefined}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx(toolButtonClass(active), className)}
    >
      {children}
    </button>
  );
}

export function toolButtonClass(active?: boolean) {
  return cx(
    "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 px-1.5 font-sans text-[0.8125rem] transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
    "disabled:cursor-not-allowed disabled:opacity-35",
    active ? "bg-ink text-paper" : "text-ink hover:bg-paper-2",
  );
}

export function ToolSeparator() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-rule-soft" />;
}
