"use client";

import type { ReactNode } from "react";
import { cx } from "@/components/admin/ui";
import { Icon, type IconName } from "../icons";

/**
 * Floating control strip shown over an atom block (figure, gallery, embed,
 * chart) on hover, keyboard focus or node selection. The grip is the drag
 * handle Tiptap uses for drag-and-drop reordering.
 */
export function NodeToolbar({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "absolute right-2 top-2 z-10 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-px border border-ink bg-paper font-sans text-ink",
        "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 group-data-[selected=true]:opacity-100",
        className,
      )}
    >
      <span
        data-drag-handle=""
        draggable="true"
        title="Drag to move (or Alt+↑ / Alt+↓)"
        aria-hidden="true"
        className="flex h-7 w-6 cursor-grab items-center justify-center text-muted hover:text-ink active:cursor-grabbing"
      >
        <Icon name="grip" size={14} />
      </span>
      <span className="label px-1.5 text-muted">{label}</span>
      {children ? <span aria-hidden className="h-4 w-px bg-rule-soft" /> : null}
      {children}
    </div>
  );
}

export function NodeAction({
  label,
  onClick,
  icon,
  children,
  active,
  danger,
  toggle,
}: {
  label: string;
  onClick: () => void;
  icon?: IconName;
  children?: ReactNode;
  active?: boolean;
  danger?: boolean;
  toggle?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={toggle ? !!active : undefined}
      onClick={onClick}
      className={cx(
        "inline-flex h-7 min-w-7 items-center justify-center gap-1 px-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
        active ? "bg-ink text-paper" : danger ? "text-danger hover:bg-danger/10" : "hover:bg-paper-2",
      )}
    >
      {icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </button>
  );
}
