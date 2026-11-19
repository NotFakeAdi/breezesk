"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useId, useMemo, useState, useTransition } from "react";
import type { TagRow } from "@/lib/admin/taxonomy";
import { createTagAction, deleteTagAction, mergeTagsAction, updateTagAction } from "@/lib/admin/taxonomy-actions";
import { formatNumber, plural } from "../format";
import { ActionMenu } from "../menu";
import { useToast } from "../toast";
import { Button, ConfirmDialog, Dialog, EmptyState, Field, Input, Select } from "../ui";
import { TaxonomyFormDialog } from "./taxonomy-form";

type Sort = "name" | "count" | "newest";

/**
 * Searchable tag list with create/edit, delete and merge. Search and sort
 * run in the browser (the whole list is loaded); every write goes through
 * a Server Action and then refreshes the server-rendered data.
 */
export function TagManager({ tags }: { tags: TagRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const id = useId();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [sort, setSort] = useState<Sort>("name");
  const [editing, setEditing] = useState<TagRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<TagRow | null>(null);
  const [merging, setMerging] = useState<TagRow | null>(null);
  const [deletePending, startDelete] = useTransition();

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const filtered = q ? tags.filter((t) => t.name.toLowerCase().includes(q) || t.slug.includes(q)) : tags;
    const sorted = [...filtered];
    if (sort === "count") sorted.sort((a, b) => b.articleCount - a.articleCount || a.name.localeCompare(b.name));
    else if (sort === "newest") sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else sorted.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    return sorted;
  }, [tags, deferredQuery, sort]);

  const unused = tags.filter((t) => t.articleCount === 0).length;

  function confirmDelete() {
    if (!deleting) return;
    const tag = deleting;
    startDelete(async () => {
      const res = await deleteTagAction(tag.id);
      if (!res.ok) {
        toast.show(res.error, "error");
        return;
      }
      toast.show(`Deleted “${tag.name}”`, "success");
      setDeleting(null);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="min-w-0 flex-1 md:max-w-sm">
          <label htmlFor={`${id}-q`} className="meta mb-1 block">
            Search tags
          </label>
          <Input id={`${id}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or slug" autoComplete="off" />
        </div>
        <div className="md:w-44">
          <label htmlFor={`${id}-sort`} className="meta mb-1 block">
            Sort by
          </label>
          <Select id={`${id}-sort`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="name">Name, A–Z</option>
            <option value="count">Most used</option>
            <option value="newest">Newest</option>
          </Select>
        </div>
        <Button variant="primary" className="md:ml-auto" onClick={() => setEditing("new")}>
          <span aria-hidden>+</span> New tag
        </Button>
      </div>

      <p className="meta mt-5" aria-live="polite">
        {query.trim()
          ? `${plural(visible.length, "match", "matches")} of ${plural(tags.length, "tag")}`
          : `${plural(tags.length, "tag")}${unused ? ` · ${formatNumber(unused)} unused` : ""}`}
      </p>

      {tags.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No tags yet"
            description="Tags are usually created as you write, from the editor’s sidebar. You can also create them here and describe them for their public pages."
            action={
              <Button variant="primary" onClick={() => setEditing("new")}>
                Create a tag
              </Button>
            }
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-4 border border-dashed border-rule-soft px-6 py-12 text-center">
          <p className="headline text-xl">No tags match “{query.trim()}”</p>
          <p className="mt-2 text-sm text-muted">Try part of the name, or create it.</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
              Clear search
            </Button>
          </div>
        </div>
      ) : (
        <table className="mt-3 w-full border-collapse text-left text-sm">
          <caption className="sr-only">Tags</caption>
          <thead>
            <tr className="border-y border-ink">
              <th scope="col" className="label py-2.5 pr-4 font-semibold">
                Tag
              </th>
              <th scope="col" className="label hidden py-2.5 pr-4 font-semibold md:table-cell">
                Public URL
              </th>
              <th scope="col" className="label py-2.5 pr-4 text-right font-semibold">
                Articles
              </th>
              <th scope="col" className="w-12 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => (
              <tr key={t.id} className="border-b border-rule-soft align-top">
                <th scope="row" className="py-3.5 pr-4 font-normal">
                  <span className="font-medium text-ink">{t.name}</span>
                  {t.articleCount === 0 ? <span className="meta ml-2 normal-case">unused</span> : null}
                  {t.description ? <p className="mt-0.5 line-clamp-1 max-w-xl text-[0.8125rem] text-muted">{t.description}</p> : null}
                  <p className="mt-0.5 font-mono text-[0.6875rem] text-muted md:hidden">/tag/{t.slug}</p>
                </th>
                <td className="hidden py-3.5 pr-4 font-mono text-xs text-ink-2 md:table-cell">/tag/{t.slug}</td>
                <td className="py-3.5 pr-4 text-right font-mono tabular">{formatNumber(t.articleCount)}</td>
                <td className="py-2.5 text-right">
                  <ActionMenu
                    label={`Actions for tag “${t.name}”`}
                    entries={[
                      { kind: "action", label: "Edit", onSelect: () => setEditing(t) },
                      {
                        kind: "action",
                        label: "Merge into…",
                        disabled: tags.length < 2,
                        onSelect: () => setMerging(t),
                      },
                      { kind: "separator" },
                      { kind: "action", label: "Delete…", tone: "danger", onSelect: () => setDeleting(t) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {editing ? (
        <TaxonomyFormDialog
          key={editing === "new" ? "new" : editing.id}
          kind="tag"
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSubmit={(values) => (editing === "new" ? createTagAction(values) : updateTagAction(editing.id, values))}
          onSaved={(values) => {
            toast.show(editing === "new" ? `Created “${values.name}”` : `Saved “${values.name}”`, "success");
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => !deletePending && setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deletePending}
        title={deleting ? `Delete “${deleting.name}”?` : "Delete tag?"}
        confirmLabel="Delete tag"
      >
        <p className="text-sm leading-relaxed text-ink-2">
          {deleting?.articleCount
            ? `It will be removed from ${plural(deleting.articleCount, "article")}. The articles themselves are not changed otherwise, and /tag/${deleting.slug} will stop working.`
            : `No articles use this tag. /tag/${deleting?.slug ?? ""} will stop working.`}{" "}
          This cannot be undone.
        </p>
        {deleting?.articleCount && tags.length > 1 ? (
          <p className="mt-3 text-[0.8125rem] text-muted">To keep those articles grouped, merge it into another tag instead.</p>
        ) : null}
      </ConfirmDialog>

      {merging ? (
        <MergeDialog
          key={merging.id}
          tag={merging}
          others={tags.filter((t) => t.id !== merging.id)}
          onClose={() => setMerging(null)}
          onMerged={(into) => {
            toast.show(`Merged “${merging.name}” into “${into}”`, "success");
            setMerging(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function MergeDialog({
  tag,
  others,
  onClose,
  onMerged,
}: {
  tag: TagRow;
  others: TagRow[];
  onClose: () => void;
  onMerged: (intoName: string) => void;
}) {
  const toast = useToast();
  const id = useId();
  const sorted = useMemo(() => [...others].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" })), [others]);
  const [target, setTarget] = useState(sorted[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const into = sorted.find((t) => t.id === target);

  function merge() {
    if (!into) return;
    startTransition(async () => {
      const res = await mergeTagsAction(tag.id, into.id);
      if (!res.ok) {
        toast.show(res.error, "error");
        return;
      }
      onMerged(into.name);
    });
  }

  return (
    <Dialog
      open
      onClose={() => !pending && onClose()}
      title={`Merge “${tag.name}”`}
      description="Combine two tags that mean the same thing."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={merge} loading={pending} disabled={!into}>
            Merge tags
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Merge into" htmlFor={`${id}-into`}>
          <Select id={`${id}-into`} value={target} onChange={(e) => setTarget(e.target.value)}>
            {sorted.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({formatNumber(t.articleCount)})
              </option>
            ))}
          </Select>
        </Field>
        {into ? (
          <p className="text-sm leading-relaxed text-ink-2">
            {tag.articleCount
              ? `${plural(tag.articleCount, "article")} tagged “${tag.name}” will be tagged “${into.name}” instead (articles that already have both keep one).`
              : `No articles use “${tag.name}”.`}{" "}
            Then “{tag.name}” is deleted and <span className="font-mono text-[0.8125rem]">/tag/{tag.slug}</span> stops working. This
            cannot be undone.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
