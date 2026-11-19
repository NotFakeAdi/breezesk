"use client";

import { cx } from "@/components/admin/ui";

/** Square on/off switch (role="switch"). Pair it with visible text or an aria-label. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-5 w-9 shrink-0 items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45",
        checked ? "border-ink bg-ink" : "border-muted bg-paper",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "block size-3 transition-transform",
          checked ? "translate-x-[1.125rem] bg-paper" : "translate-x-[0.1875rem] bg-muted",
        )}
      />
    </button>
  );
}
