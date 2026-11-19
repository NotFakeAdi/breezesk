import { useEffect, useRef } from "react";

/**
 * The admin <Dialog> opens with `showModal()` in an effect, after its children
 * mounted, and the browser then focuses the first focusable element (the
 * header's Close button) — overriding React's `autoFocus`. Components that
 * render a Dialog use this to focus their main field once the dialog is open.
 */
export function useInitialFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const end = el.value.length;
        el.setSelectionRange(end, end);
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return ref;
}
