import { STATUS_LABELS, type ArticleStatus } from "@/lib/articles/schema";
import { Badge } from "./ui";

/** Article status badge, plus an optional "Unpublished changes" flag for live articles with pending edits. */
export function StatusBadge({
  status,
  pending,
  due,
}: {
  status: ArticleStatus;
  /** Published/scheduled article with saved edits that are not live yet. */
  pending?: boolean;
  /** Scheduled article whose time has passed (already visible to readers). */
  due?: boolean;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge tone={status}>{status === "scheduled" && due ? "Live · scheduled" : STATUS_LABELS[status]}</Badge>
      {pending ? <Badge tone="warning">Unpublished changes</Badge> : null}
    </span>
  );
}
