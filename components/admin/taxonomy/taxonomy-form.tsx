"use client";

import { useId, useState, useTransition } from "react";
import { slugify } from "@/lib/slug";
import { useToast } from "../toast";
import { Button, Dialog, Field, Input, Notice, Textarea } from "../ui";

export type TaxonomyValues = { name: string; slug: string; description: string };
type Result = { ok: true; data: unknown } | { ok: false; error: string; field?: string };

const CONFIG = {
  category: { noun: "category", prefix: "/category/", nameMax: 60, slugMax: 80, descMax: 400 },
  tag: { noun: "tag", prefix: "/tag/", nameMax: 50, slugMax: 60, descMax: 300 },
} as const;

/**
 * Create/edit dialog for a category or tag. The slug follows the name until
 * the editor types their own; changing an existing slug shows a warning,
 * because it changes the public URL.
 */
export function TaxonomyFormDialog({
  kind,
  initial,
  onClose,
  onSubmit,
  onSaved,
}: {
  kind: "category" | "tag";
  /** Present when editing. */
  initial?: TaxonomyValues & { id: string };
  onClose: () => void;
  onSubmit: (values: TaxonomyValues) => Promise<Result>;
  onSaved: (values: TaxonomyValues) => void;
}) {
  const cfg = CONFIG[kind];
  const formId = useId();
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const effectiveSlug = slugTouched && slug.trim() ? slugify(slug, cfg.slugMax) : slugify(name, cfg.slugMax);
  const slugChanged = !!initial && effectiveSlug !== initial.slug && effectiveSlug !== "";
  const editing = !!initial;

  function submit() {
    setError(null);
    if (!name.trim()) {
      setError({ field: "name", message: `Give the ${cfg.noun} a name.` });
      return;
    }
    const values = { name: name.trim(), slug: effectiveSlug, description: description.trim() };
    startTransition(async () => {
      const res = await onSubmit(values);
      if (!res.ok) {
        setError({ field: res.field, message: res.error });
        if (!res.field) toast.show(res.error, "error");
        return;
      }
      onSaved(values);
    });
  }

  return (
    <Dialog
      open
      onClose={() => !pending && onClose()}
      title={editing ? `Edit ${cfg.noun}` : `New ${cfg.noun}`}
      description={editing ? initial.name : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} loading={pending}>
            {editing ? "Save changes" : `Create ${cfg.noun}`}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="space-y-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {error && !error.field ? <Notice tone="error">{error.message}</Notice> : null}
        <Field
          label="Name"
          htmlFor={`${formId}-name`}
          error={error?.field === "name" ? error.message : null}
          aside={`${name.length}/${cfg.nameMax}`}
        >
          <Input
            id={`${formId}-name`}
            value={name}
            maxLength={cfg.nameMax}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={error?.field === "name" || undefined}
            data-autofocus
            required
          />
        </Field>
        <Field
          label="Slug"
          htmlFor={`${formId}-slug`}
          error={error?.field === "slug" ? error.message : null}
          hint={
            <>
              Public address: <span className="font-mono text-ink">{cfg.prefix}{effectiveSlug || "…"}</span>
              {!slugTouched ? " — follows the name until you edit it." : null}
            </>
          }
        >
          <div className="flex">
            <span className="flex h-10 items-center border border-r-0 border-rule-soft bg-paper-2 px-2.5 font-mono text-xs text-muted">
              {cfg.prefix}
            </span>
            <Input
              id={`${formId}-slug`}
              value={slugTouched ? slug : effectiveSlug}
              placeholder={slugify(name, cfg.slugMax)}
              maxLength={cfg.slugMax}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              onBlur={() => {
                if (slugTouched) setSlug((s) => slugify(s, cfg.slugMax));
              }}
              aria-invalid={error?.field === "slug" || undefined}
              className="font-mono"
              spellCheck={false}
              autoCapitalize="off"
            />
          </div>
        </Field>
        {slugChanged ? (
          <Notice tone="warning">
            Changing the slug changes the public URL from <span className="font-mono">{cfg.prefix}{initial.slug}</span> to{" "}
            <span className="font-mono">{cfg.prefix}{effectiveSlug}</span>. Links to the old address (bookmarks, search results, other
            sites) will stop working.
            {kind === "category" ? " Links in your navigation menu are updated automatically." : ""}
          </Notice>
        ) : null}
        <Field
          label="Description"
          htmlFor={`${formId}-desc`}
          error={error?.field === "description" ? error.message : null}
          hint={kind === "category" ? "Shown at the top of the category page and used for search engines." : "Optional. Shown on the tag page."}
          aside={`${description.length}/${cfg.descMax}`}
        >
          <Textarea
            id={`${formId}-desc`}
            value={description}
            maxLength={cfg.descMax}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
