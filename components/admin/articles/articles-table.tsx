"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  archiveArticleAction,
  deleteArticleAction,
  duplicateArticleAction,
  restoreArchivedAction,
  setFeaturedAction,
  unpublishArticleAction,
} from "@/lib/articles/actions";
import type { AdminArticleRow } from "@/lib/articles/service";
import { cn, formatNumber } from "../format";
import { ActionMenu, type MenuEntry } from "../menu";
import { StatusBadge } from "../status-badge";
import { LocalTime } from "../time";
import { useToast } from "../toast";
import { ConfirmDialog, Spinner } from "../ui";

export type ArticleListRow = AdminArticleRow & {
  /** Visible to readers right now (published, or scheduled and due). */
  live: boolean;
};

type ConfirmKind = "delete" | "unpublish" | "archive";

const editHref = (id: string) => `/admin/articles/${id}/edit`;
const titleOf = (r: { title: string }) => r.title.trim() || "Untitled";

/**
 * Article list: a semantic table from md up, stacked cards below. Row
 * actions run Server Actions, then refresh the server-rendered list.
 */
export function ArticlesTable({ rows }: { rows: ArticleListRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState<{ kind: ConfirmKind; row: ArticleListRow } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(row: ArticleListRow, task: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string, after?: () => void) {
    setBusyId(row.id);
    startTransition(async () => {
      const res = await task();
      if (!res.ok) {
        toast.show(res.error, "error");
      } else {
        toast.show(success, "success");
        setConfirm(null);
        after?.();
        router.refresh();
      }
      setBusyId(null);
    });
  }

  function onConfirm() {
    if (!confirm) return;
    const { kind, row } = confirm;
    if (kind === "delete") run(row, () => deleteArticleAction(row.id), `Deleted “${titleOf(row)}”`);
    if (kind === "unpublish") run(row, () => unpublishArticleAction(row.id), `“${titleOf(row)}” moved to drafts`);
    if (kind === "archive") run(row, () => archiveArticleAction(row.id), `Archived “${titleOf(row)}”`);
  }

  function entriesFor(row: ArticleListRow): MenuEntry[] {
    const entries: MenuEntry[] = [{ kind: "link", label: "Edit", href: editHref(row.id) }];
    if (row.live) entries.push({ kind: "link", label: "View live", href: `/articles/${row.slug}`, external: true });
    entries.push({ kind: "link", label: "Preview", href: `/preview/${row.id}`, external: true });
    entries.push({
      kind: "action",
      label: "Duplicate",
      onSelect: () => {
        setBusyId(row.id);
        startTransition(async () => {
          const res = await duplicateArticleAction(row.id);
          if (!res.ok) {
            toast.show(res.error, "error");
            setBusyId(null);
            return;
          }
          toast.show("Duplicated. Opening the copy…", "success");
          router.push(editHref(res.data.id));
        });
      },
    });
    entries.push({ kind: "separator" });
    if (row.status === "published" || row.status === "scheduled") {
      entries.push({ kind: "action", label: "Unpublish", hint: "to drafts", onSelect: () => setConfirm({ kind: "unpublish", row }) });
    }
    if (row.status === "archived") {
      entries.push({
        kind: "action",
        label: "Restore",
        hint: "to drafts",
        onSelect: () => run(row, () => restoreArchivedAction(row.id), `Restored “${titleOf(row)}” to drafts`),
      });
    } else {
      entries.push({
        kind: "action",
        label: "Archive",
        onSelect: () =>
          row.live || row.status === "scheduled"
            ? setConfirm({ kind: "archive", row })
            : run(row, () => archiveArticleAction(row.id), `Archived “${titleOf(row)}”`),
      });
    }
    entries.push({ kind: "separator" });
    entries.push({ kind: "action", label: "Delete…", tone: "danger", onSelect: () => setConfirm({ kind: "delete", row }) });
    return entries;
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Articles</caption>
          <thead>
            <tr className="border-y border-ink">
              <th scope="col" className="w-10 py-2.5 pl-1">
                <span className="sr-only">Featured</span>
                <span aria-hidden className="label text-muted">
                  ★
                </span>
              </th>
              <th scope="col" className="label py-2.5 pr-4 font-semibold">
                Title
              </th>
              <th scope="col" className="label hidden py-2.5 pr-4 font-semibold lg:table-cell">
                Category
              </th>
              <th scope="col" className="label py-2.5 pr-4 font-semibold">
                Date
              </th>
              <th scope="col" className="label hidden py-2.5 pr-4 font-semibold xl:table-cell">
                Updated
              </th>
              <th scope="col" className="label py-2.5 pr-4 text-right font-semibold">
                Views
              </th>
              <th scope="col" className="w-12 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                aria-busy={busyId === row.id || undefined}
                className={cn("border-b border-rule-soft align-top transition-opacity", busyId === row.id && "opacity-50")}
              >
                <td className="py-4 pl-1">
                  <FeaturedToggle row={row} />
                </td>
                <th scope="row" className="py-4 pr-4 font-normal">
                  <Link href={editHref(row.id)} className="font-serif text-[1.0625rem] leading-snug text-ink hover:underline hover:underline-offset-4">
                    {titleOf(row)}
                  </Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <StatusBadge status={row.status} pending={row.hasPendingChanges} due={row.status === "scheduled" && row.live} />
                    <span className="truncate font-mono text-[0.6875rem] text-muted">/articles/{row.slug}</span>
                  </div>
                </th>
                <td className="hidden py-4 pr-4 text-ink-2 lg:table-cell">{row.categoryName ?? <span className="text-muted">—</span>}</td>
                <td className="py-4 pr-4">
                  <DateCell row={row} />
                </td>
                <td className="meta hidden py-4 pr-4 xl:table-cell">
                  <LocalTime iso={row.updatedAt} style="relative" />
                </td>
                <td className="py-4 pr-4 text-right font-mono tabular">{formatNumber(row.views)}</td>
                <td className="py-3 pr-1 text-right">
                  {busyId === row.id && isPending ? (
                    <span className="inline-flex size-8 items-center justify-center">
                      <Spinner />
                    </span>
                  ) : (
                    <ActionMenu label={`Actions for “${titleOf(row)}”`} entries={entriesFor(row)} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="border-t border-ink md:hidden">
        {rows.map((row) => (
          <li key={row.id} aria-busy={busyId === row.id || undefined} className={cn("border-b border-rule-soft py-4", busyId === row.id && "opacity-50")}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <Link href={editHref(row.id)} className="font-serif text-lg leading-snug text-ink">
                  {titleOf(row)}
                </Link>
                <div className="mt-2">
                  <StatusBadge status={row.status} pending={row.hasPendingChanges} due={row.status === "scheduled" && row.live} />
                </div>
                <p className="meta mt-2 flex flex-wrap gap-x-2 gap-y-1">
                  {row.categoryName ? <span>{row.categoryName}</span> : null}
                  <DateCell row={row} inline />
                  <span>
                    {formatNumber(row.views)} {row.views === 1 ? "view" : "views"}
                  </span>
                </p>
              </div>
              <div className="-mr-1 flex shrink-0 items-center">
                <FeaturedToggle row={row} />
                {busyId === row.id && isPending ? (
                  <span className="inline-flex size-8 items-center justify-center">
                    <Spinner />
                  </span>
                ) : (
                  <ActionMenu label={`Actions for “${titleOf(row)}”`} entries={entriesFor(row)} />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={confirm?.kind === "delete"}
        onClose={() => !isPending && setConfirm(null)}
        onConfirm={onConfirm}
        loading={isPending}
        title="Delete this article?"
        confirmLabel="Delete permanently"
        description={confirm ? `“${titleOf(confirm.row)}”` : undefined}
      >
        <p className="text-sm leading-relaxed text-ink-2">
          This permanently deletes the article and every one of its revisions. It cannot be undone.
          {confirm?.row.live ? " It will disappear from the site immediately and its URL will stop working." : ""}
        </p>
        {confirm?.row.live ? (
          <p className="mt-3 text-sm leading-relaxed text-muted">To take it offline but keep it, unpublish or archive it instead.</p>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === "unpublish"}
        onClose={() => !isPending && setConfirm(null)}
        onConfirm={onConfirm}
        loading={isPending}
        tone="primary"
        title="Unpublish this article?"
        confirmLabel="Unpublish"
        description={confirm ? `“${titleOf(confirm.row)}”` : undefined}
      >
        <p className="text-sm leading-relaxed text-ink-2">
          {confirm?.row.live
            ? "It will be taken off the site and moved to drafts. Its publish date is cleared; publish it again from the editor whenever you like."
            : "It will no longer go live at its scheduled time and will move back to drafts."}
          {confirm?.row.hasPendingChanges ? " Its unpublished changes are kept in the draft." : ""}
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === "archive"}
        onClose={() => !isPending && setConfirm(null)}
        onConfirm={onConfirm}
        loading={isPending}
        tone="primary"
        title="Archive this article?"
        confirmLabel="Archive"
        description={confirm ? `“${titleOf(confirm.row)}”` : undefined}
      >
        <p className="text-sm leading-relaxed text-ink-2">
          {confirm?.row.live
            ? "It will be removed from the site and kept in the archive with its revisions. You can restore it to drafts later."
            : "It will not go live and will move to the archive. You can restore it to drafts later."}
        </p>
      </ConfirmDialog>
    </>
  );
}

function DateCell({ row, inline }: { row: ArticleListRow; inline?: boolean }) {
  const label =
    row.status === "scheduled" && !row.live
      ? "Scheduled"
      : row.status === "published" || row.status === "scheduled"
        ? "Published"
        : row.status === "archived" && row.publishedAt
          ? "Was live"
          : null;
  if (!label || !row.publishedAt) {
    return inline ? null : <span className="text-muted">—</span>;
  }
  if (inline) {
    return (
      <span>
        {label} <LocalTime iso={row.publishedAt} style={row.status === "scheduled" ? "datetime" : "date"} />
      </span>
    );
  }
  return (
    <div className="leading-tight">
      <span className={cn("meta block", row.status === "scheduled" && !row.live && "text-accent")}>{label}</span>
      <span className="mt-1 block text-[0.8125rem] text-ink-2">
        <LocalTime iso={row.publishedAt} style={row.status === "scheduled" ? "datetime" : "date"} />
      </span>
    </div>
  );
}

/** Optimistic featured star. */
function FeaturedToggle({ row }: { row: ArticleListRow }) {
  const router = useRouter();
  const toast = useToast();
  const [featured, setFeatured] = useState(row.featured);
  const [seen, setSeen] = useState(row.featured);
  const [pending, startTransition] = useTransition();
  if (row.featured !== seen) {
    setSeen(row.featured);
    setFeatured(row.featured);
  }

  return (
    <button
      type="button"
      aria-pressed={featured}
      aria-label={featured ? `Remove “${titleOf(row)}” from featured` : `Feature “${titleOf(row)}”`}
      title={featured ? "Featured — click to unfeature" : "Feature this article"}
      disabled={pending}
      onClick={() => {
        const next = !featured;
        setFeatured(next);
        startTransition(async () => {
          const res = await setFeaturedAction(row.id, next);
          if (!res.ok) {
            setFeatured(!next);
            toast.show(res.error, "error");
            return;
          }
          toast.show(next ? `Featured “${titleOf(row)}”` : `“${titleOf(row)}” is no longer featured`, "success");
          router.refresh();
        });
      }}
      className={cn(
        "inline-flex size-8 items-center justify-center text-base leading-none transition-colors disabled:opacity-60",
        featured ? "text-accent" : "text-muted hover:text-ink",
      )}
    >
      <span aria-hidden>{featured ? "★" : "☆"}</span>
    </button>
  );
}
