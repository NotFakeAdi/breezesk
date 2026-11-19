"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { CategoryRow } from "@/lib/admin/taxonomy";
import {
  createCategoryAction,
  deleteCategoryAction,
  reorderCategoriesAction,
  updateCategoryAction,
} from "@/lib/admin/taxonomy-actions";
import { cn, formatNumber, plural } from "../format";
import { ActionMenu } from "../menu";
import { useToast } from "../toast";
import { Button, ConfirmDialog, EmptyState, Select } from "../ui";
import { TaxonomyFormDialog } from "./taxonomy-form";

/**
 * Ordered list of categories with create/edit dialogs, up/down reordering
 * (persisted for every row in one transaction) and a delete dialog that
 * asks what happens to the category's articles.
 */
export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [list, setList] = useState(categories);
  const [seen, setSeen] = useState(categories);
  if (categories !== seen) {
    setSeen(categories);
    setList(categories);
  }
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [reordering, startReorder] = useTransition();
  const focusAfterMove = useRef<{ id: string; dir: "up" | "down" } | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = focusAfterMove.current;
    if (!target) return;
    focusAfterMove.current = null;
    const root = tableRef.current;
    const btn =
      root?.querySelector<HTMLButtonElement>(`[data-move="${target.id}:${target.dir}"]:not(:disabled)`) ??
      root?.querySelector<HTMLButtonElement>(`[data-move^="${target.id}:"]:not(:disabled)`);
    btn?.focus();
  }, [list]);

  function move(index: number, dir: "up" | "down") {
    const to = dir === "up" ? index - 1 : index + 1;
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    const previous = list;
    focusAfterMove.current = { id: item.id, dir };
    setList(next);
    setAnnouncement(`${item.name} moved to position ${to + 1} of ${next.length}.`);
    startReorder(async () => {
      const res = await reorderCategoriesAction(next.map((c) => c.id));
      if (!res.ok) {
        setList(previous);
        toast.show(res.error, "error");
        setAnnouncement(`Could not save the new order. ${res.error}`);
        return;
      }
      router.refresh();
    });
  }

  const totalArticles = list.reduce((s, c) => s + c.articleCount, 0);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="meta">
          {plural(list.length, "category", "categories")} · {plural(totalArticles, "article")} filed
          {reordering ? " · Saving order…" : ""}
        </p>
        <Button variant="primary" onClick={() => setEditing("new")}>
          <span aria-hidden>+</span> New category
        </Button>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {list.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No categories yet"
            description="Categories are the magazine’s sections — Markets, Ideas, Journal. Each gets its own page at /category/… and can appear in the navigation and on the homepage."
            action={
              <Button variant="primary" onClick={() => setEditing("new")}>
                Create the first category
              </Button>
            }
          />
        </div>
      ) : (
        <div ref={tableRef} className="mt-5">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Categories, in the order readers see them</caption>
            <thead>
              <tr className="border-y border-ink">
                <th scope="col" className="label w-12 py-2.5 font-semibold sm:w-28">
                  Order
                </th>
                <th scope="col" className="label py-2.5 pr-4 font-semibold">
                  Category
                </th>
                <th scope="col" className="label hidden py-2.5 pr-4 font-semibold lg:table-cell">
                  Public URL
                </th>
                <th scope="col" className="label py-2.5 pr-3 text-right font-semibold">
                  Articles
                </th>
                <th scope="col" className="w-10 py-2.5 sm:w-auto">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((c, i) => (
                <tr key={c.id} className="border-b border-rule-soft align-top">
                  <td className="py-3 sm:py-4">
                    <div className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-1">
                      <span className="headline hidden w-7 text-2xl leading-none text-muted tabular sm:inline" aria-hidden>
                        {i + 1}
                      </span>
                      <MoveButton
                        dir="up"
                        id={c.id}
                        label={`Move ${c.name} up`}
                        disabled={i === 0 || reordering}
                        onClick={() => move(i, "up")}
                      />
                      <MoveButton
                        dir="down"
                        id={c.id}
                        label={`Move ${c.name} down`}
                        disabled={i === list.length - 1 || reordering}
                        onClick={() => move(i, "down")}
                      />
                    </div>
                  </td>
                  <th scope="row" className="py-4 pr-4 font-normal">
                    <span className="font-serif text-lg leading-snug text-ink">{c.name}</span>
                    {c.description ? <p className="mt-1 line-clamp-2 max-w-xl text-[0.8125rem] text-muted">{c.description}</p> : null}
                    <p className="mt-1 break-all font-mono text-[0.6875rem] text-muted lg:hidden">/category/{c.slug}</p>
                  </th>
                  <td className="hidden py-4 pr-4 lg:table-cell">
                    <a
                      href={`/category/${c.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-ink-2 hover:text-ink hover:underline hover:underline-offset-4"
                    >
                      /category/{c.slug}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </td>
                  <td className="py-4 pr-3 text-right">
                    <Link
                      href={`/admin/articles?category=${c.id}`}
                      className="font-mono text-sm tabular text-ink hover:underline hover:underline-offset-4"
                      aria-label={`${plural(c.articleCount, "article")} in ${c.name}`}
                    >
                      {formatNumber(c.articleCount)}
                    </Link>
                    <span className="meta mt-0.5 block whitespace-nowrap normal-case">{formatNumber(c.publishedCount)} live</span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="hidden justify-end gap-1 sm:flex">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger/5"
                        onClick={() => setDeleting(c)}
                        aria-label={`Delete ${c.name}`}
                      >
                        Delete
                      </Button>
                    </div>
                    <div className="sm:hidden">
                      <ActionMenu
                        label={`Actions for ${c.name}`}
                        entries={[
                          { kind: "action", label: "Edit", onSelect: () => setEditing(c) },
                          { kind: "separator" },
                          { kind: "action", label: "Delete…", tone: "danger", onSelect: () => setDeleting(c) },
                        ]}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-[0.8125rem] text-muted">
            The order here is the order categories appear on the site (navigation lists, the homepage category strip).
          </p>
        </div>
      )}

      {editing ? (
        <TaxonomyFormDialog
          key={editing === "new" ? "new" : editing.id}
          kind="category"
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSubmit={(values) => (editing === "new" ? createCategoryAction(values) : updateCategoryAction(editing.id, values))}
          onSaved={(values) => {
            toast.show(editing === "new" ? `Created “${values.name}”` : `Saved “${values.name}”`, "success");
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}

      {deleting ? (
        <DeleteCategoryDialog
          key={deleting.id}
          category={deleting}
          others={list.filter((c) => c.id !== deleting.id)}
          onClose={() => setDeleting(null)}
          onDeleted={(moved, targetName) => {
            toast.show(
              moved
                ? targetName
                  ? `Deleted “${deleting.name}”. ${plural(moved, "article")} moved to “${targetName}”.`
                  : `Deleted “${deleting.name}”. ${plural(moved, "article")} left uncategorised.`
                : `Deleted “${deleting.name}”`,
              "success",
            );
            setDeleting(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function MoveButton({
  dir,
  id,
  label,
  disabled,
  onClick,
}: {
  dir: "up" | "down";
  id: string;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-move={`${id}:${dir}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center border border-transparent text-ink-2 transition-colors hover:border-rule-soft hover:text-ink disabled:pointer-events-none disabled:opacity-25"
    >
      <span aria-hidden className="font-mono text-xs">
        {dir === "up" ? "↑" : "↓"}
      </span>
    </button>
  );
}

function DeleteCategoryDialog({
  category,
  others,
  onClose,
  onDeleted,
}: {
  category: CategoryRow;
  others: CategoryRow[];
  onClose: () => void;
  onDeleted: (moved: number, targetName: string | null) => void;
}) {
  const toast = useToast();
  const id = useId();
  const [mode, setMode] = useState<"move" | "leave">(others.length ? "move" : "leave");
  const [target, setTarget] = useState(others[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const count = category.articleCount;

  function confirm() {
    const moveTo = count && mode === "move" ? target || null : null;
    if (count && mode === "move" && !moveTo) {
      toast.show("Choose a category to move the articles to.", "error");
      return;
    }
    startTransition(async () => {
      const res = await deleteCategoryAction(category.id, { moveTo });
      if (!res.ok) {
        toast.show(res.error, "error");
        return;
      }
      onDeleted(res.data.moved, moveTo ? (others.find((o) => o.id === moveTo)?.name ?? null) : null);
    });
  }

  return (
    <ConfirmDialog
      open
      onClose={() => !pending && onClose()}
      onConfirm={confirm}
      loading={pending}
      title={`Delete “${category.name}”?`}
      confirmLabel="Delete category"
      description={`/category/${category.slug} will stop working.`}
    >
      {count === 0 ? (
        <p className="text-sm leading-relaxed text-ink-2">No articles use this category. Deleting it cannot be undone.</p>
      ) : (
        <fieldset className="space-y-4">
          <legend className="text-sm leading-relaxed text-ink-2">
            {plural(count, "article")} {count === 1 ? "is" : "are"} filed under “{category.name}”
            {category.publishedCount ? ` (${formatNumber(category.publishedCount)} live)` : ""}. What should happen to{" "}
            {count === 1 ? "it" : "them"}?
          </legend>
          {others.length ? (
            <div className={cn("border p-3", mode === "move" ? "border-ink" : "border-rule-soft")}>
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="radio"
                  name={`${id}-mode`}
                  value="move"
                  checked={mode === "move"}
                  onChange={() => setMode("move")}
                  className="mt-0.5 size-4 accent-ink"
                />
                <span className="font-medium text-ink">Move {count === 1 ? "it" : "them"} to another category</span>
              </label>
              <div className="mt-3 pl-7">
                <label htmlFor={`${id}-target`} className="sr-only">
                  Destination category
                </label>
                <Select id={`${id}-target`} value={target} onChange={(e) => setTarget(e.target.value)} disabled={mode !== "move"}>
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          ) : null}
          <label className={cn("flex items-start gap-3 border p-3 text-sm", mode === "leave" ? "border-ink" : "border-rule-soft")}>
            <input
              type="radio"
              name={`${id}-mode`}
              value="leave"
              checked={mode === "leave"}
              onChange={() => setMode("leave")}
              className="mt-0.5 size-4 accent-ink"
            />
            <span>
              <span className="font-medium text-ink">Leave {count === 1 ? "it" : "them"} uncategorised</span>
              <span className="mt-0.5 block text-[0.8125rem] text-muted">You can file {count === 1 ? "it" : "them"} again from the editor.</span>
            </span>
          </label>
          <p className="text-[0.8125rem] leading-relaxed text-muted">
            Homepage sections that show this category follow the same choice. Deleting the category cannot be undone.
          </p>
        </fieldset>
      )}
    </ConfirmDialog>
  );
}
