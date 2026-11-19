"use client";

import { useFormStatus } from "react-dom";
import { createArticleAction } from "@/lib/articles/actions";
import { buttonClass, Spinner } from "./ui";

function Submit({ label, variant, size, className }: { label: string; variant: "primary" | "secondary" | "ghost"; size: "sm" | "md"; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass(variant, size, className)} disabled={pending} aria-busy={pending || undefined}>
      {pending ? <Spinner /> : <span aria-hidden>+</span>}
      {pending ? "Creating…" : label}
    </button>
  );
}

/** Creates a draft and opens it in the editor (Server Action form, works without JS). */
export function NewArticleButton({
  label = "New article",
  variant = "primary",
  size = "md",
  className,
}: {
  label?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <form action={createArticleAction} className="contents">
      <Submit label={label} variant={variant} size={size} className={className} />
    </form>
  );
}

/** Nav-styled variant for the sidebar. */
export function NewArticleNavItem() {
  return (
    <form action={createArticleAction}>
      <NavSubmit />
    </form>
  );
}

function NavSubmit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className="group flex w-full items-center justify-between border-l-2 border-transparent py-1.5 pl-3 pr-2 text-left text-sm text-ink-2 transition-colors hover:text-ink disabled:opacity-60"
    >
      <span>{pending ? "Creating draft…" : "New article"}</span>
      {pending ? <Spinner /> : <span aria-hidden className="font-mono text-xs text-muted group-hover:text-ink">+</span>}
    </button>
  );
}
