"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { cx } from "@/components/admin/ui";
import { Icon } from "../icons";
import type { InsertItem } from "../insert-items";

export type SlashMenuProps = {
  items: InsertItem[];
  query: string;
  command: (item: InsertItem) => void;
};

export type SlashMenuHandle = { onKeyDown: (event: KeyboardEvent) => boolean };

/**
 * Keyboard-navigable block picker shown when typing "/" in an empty
 * paragraph. Focus stays in the editor; keys are forwarded by the
 * suggestion plugin through `onKeyDown`.
 */
export const SlashMenu = forwardRef<SlashMenuHandle, SlashMenuProps>(function SlashMenu({ items, query, command }, ref) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const found = items.findIndex((i) => i.id === activeId);
  const active = found >= 0 ? found : 0;

  useImperativeHandle(
    ref,
    () => ({
      onKeyDown(event) {
        if (!items.length) return false;
        if (event.key === "ArrowDown") {
          setActiveId(items[(active + 1) % items.length].id);
          return true;
        }
        if (event.key === "ArrowUp") {
          setActiveId(items[(active - 1 + items.length) % items.length].id);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          command(items[active]);
          return true;
        }
        return false;
      },
    }),
    [items, active, command],
  );

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label="Insert block"
      className="max-h-80 w-72 overflow-y-auto border border-ink bg-paper py-1 font-sans text-ink shadow-[0_10px_30px_-14px_rgba(0,0,0,0.35)]"
    >
      {items.length === 0 ? (
        <p className="px-3 py-3 text-sm text-muted">No blocks match “{query}”.</p>
      ) : (
        items.map((item, i) => {
          const showGroup = !query && (i === 0 || items[i - 1].group !== item.group);
          return (
            <div key={item.id}>
              {showGroup ? <p className="label px-3 pb-1 pt-2 text-muted">{item.group}</p> : null}
              <button
                type="button"
                role="option"
                aria-selected={i === active}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => {
                  if (i !== active) setActiveId(item.id);
                }}
                onClick={() => command(item)}
                className={cx(
                  "flex w-full items-center gap-3 px-3 py-1.5 text-left",
                  i === active ? "bg-ink text-paper" : "hover:bg-paper-2",
                )}
              >
                <span
                  className={cx(
                    "flex size-7 shrink-0 items-center justify-center border",
                    i === active ? "border-paper/40" : "border-rule-soft",
                  )}
                >
                  <Icon name={item.icon} size={14} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm">{item.label}</span>
                  <span className={cx("block truncate text-xs", i === active ? "text-paper/70" : "text-muted")}>{item.hint}</span>
                </span>
              </button>
            </div>
          );
        })
      )}
    </div>
  );
});
