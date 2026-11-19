"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Renders children into document.body. Used for dialogs opened from inside
 * node views so their DOM (and events) never live inside ProseMirror's
 * contenteditable tree. Only render this on the client (node views are
 * client-only by construction).
 */
export function Portal({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
