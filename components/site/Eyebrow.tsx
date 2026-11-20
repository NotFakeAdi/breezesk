import type { ReactNode } from "react";
import { BackButton } from "./BackButton";

/**
 * The small label above a page's title ("Section", "Archive", "About"…),
 * with the Back button in front of it, divided by a hairline.
 */
export function Eyebrow({ as: Tag = "p", children }: { as?: "p" | "h1"; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <BackButton />
      <span aria-hidden className="h-3 w-px bg-rule-soft" />
      <Tag className="label text-muted">{children}</Tag>
    </div>
  );
}
