"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, cx, Field, Input, Notice, Panel, Select } from "@/components/admin/ui";
import type { CategoryOption } from "@/lib/admin/homepage";
import { saveNavigationSettingsAction } from "@/lib/admin/settings-actions";
import { navigationSchema, navItemSchema, type NavigationSettings } from "@/lib/settings/schema";
import { collectIssues } from "./issues";
import { SaveBar } from "./save-bar";
import { useUnsavedChanges } from "./use-unsaved-changes";

const MAX_ITEMS = 10;

const BUILT_IN = [
  { label: "Archive", href: "/archive" },
  { label: "Search", href: "/search" },
  { label: "About", href: "/about" },
] as const;

type Row = { key: string; label: string; href: string };

const toPlain = (rows: Row[]) => rows.map(({ label, href }) => ({ label, href }));

/** Edits the header navigation (`navigation` setting). */
export function NavigationForm({
  initial,
  categories,
  siteName,
}: {
  initial: NavigationSettings;
  categories: CategoryOption[];
  siteName: string;
}) {
  const toast = useToast();
  const uid = useId();
  const nextKey = useRef(0);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial.items));
  const [rows, setRows] = useState<Row[]>(() => initial.items.map((item, i) => ({ key: `i${i}`, ...item })));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const [categoryChoice, setCategoryChoice] = useState("");
  const [custom, setCustom] = useState({ label: "", href: "" });
  const [customErrors, setCustomErrors] = useState<Record<string, string>>({});

  const items = toPlain(rows);
  const dirty = JSON.stringify(items) !== baseline;
  useUnsavedChanges(dirty);

  const validation = navigationSchema.safeParse({ items });
  const errors = collectIssues(validation.success ? null : validation.error);
  const full = rows.length >= MAX_ITEMS;
  const usedHrefs = new Set(rows.map((r) => r.href.trim()));

  const errorFor = (index: number, field: "label" | "href") => {
    const row = rows[index];
    if (!submitted && !touched[`${row.key}.${field}`]) return null;
    return errors[`items.${index}.${field}`] ?? null;
  };

  function newKey() {
    nextKey.current += 1;
    return `n${nextKey.current}`;
  }

  function add(item: { label: string; href: string }) {
    if (rows.length >= MAX_ITEMS) return;
    setRows((r) => [...r, { key: newKey(), ...item }]);
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function move(index: number, delta: -1 | 1) {
    setRows((r) => {
      const next = [...r];
      const [row] = next.splice(index, 1);
      next.splice(index + delta, 0, row);
      return next;
    });
  }

  function addCustom() {
    const result = navItemSchema.safeParse(custom);
    if (!result.success) {
      setCustomErrors(collectIssues(result.error));
      return;
    }
    add(result.data);
    setCustom({ label: "", href: "" });
    setCustomErrors({});
  }

  function addCategory() {
    const category = categories.find((c) => c.id === categoryChoice);
    if (!category) return;
    add({ label: category.name, href: `/category/${category.slug}` });
    setCategoryChoice("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.success) {
      toast.show("Fix the highlighted links before saving.", "error");
      return;
    }
    startSaving(async () => {
      const res = await saveNavigationSettingsAction({ items });
      if (!res.ok) return toast.show(res.error, "error");
      setBaseline(JSON.stringify(res.data.items));
      setRows(res.data.items.map((item) => ({ key: newKey(), ...item })));
      setSubmitted(false);
      setTouched({});
      toast.show("Navigation saved", "success");
    });
  }

  function discard() {
    const restored = JSON.parse(baseline) as NavigationSettings["items"];
    setRows(restored.map((item) => ({ key: newKey(), ...item })));
    setSubmitted(false);
    setTouched({});
  }

  const previewItems = rows.length
    ? rows.map((r) => ({ key: r.key, label: r.label.trim() || "Untitled" }))
    : categories.map((c) => ({ key: c.id, label: c.name }));

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {/* Live preview */}
      <section aria-labelledby={`${uid}-preview`} className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id={`${uid}-preview`} className="label text-ink">
            Preview
          </h2>
          {!rows.length ? <span className="meta normal-case">Automatic: your categories</span> : null}
        </div>
        <div className="border-y border-ink bg-paper">
          <div className="flex items-center gap-6 overflow-x-auto px-1 py-3.5">
            <span className="shrink-0 font-sans text-sm font-extrabold uppercase tracking-[-0.02em]">{siteName}</span>
            <span aria-hidden className="h-4 w-px shrink-0 bg-rule-soft" />
            {previewItems.length ? (
              <ul className="flex shrink-0 gap-5">
                {previewItems.map((item) => (
                  <li key={item.key} className={cx("label whitespace-nowrap", rows.length ? "text-ink" : "text-muted")}>
                    {item.label}
                  </li>
                ))}
              </ul>
            ) : (
              <span className="meta normal-case">No links</span>
            )}
          </div>
        </div>
      </section>

      {!rows.length ? (
        <Notice>
          No links are set, so the site header lists your categories automatically, in the order set on the
          Categories page. Add links below to choose exactly what appears.
        </Notice>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Current items */}
        <Panel
          title="Links"
          description={`${rows.length} of ${MAX_ITEMS}. Shown left to right in this order.`}
        >
          {rows.length ? (
            <ol className="-my-2 divide-y divide-rule-soft">
              {rows.map((row, index) => {
                const labelError = errorFor(index, "label");
                const hrefError = errorFor(index, "href");
                const name = row.label.trim() || `link ${index + 1}`;
                return (
                  <li key={row.key} className="grid gap-3 py-4 sm:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:items-start">
                    <span className="meta tabular pt-3">{String(index + 1).padStart(2, "0")}</span>
                    <Field label="Label" htmlFor={`${uid}-${row.key}-label`} error={labelError}>
                      <Input
                        id={`${uid}-${row.key}-label`}
                        value={row.label}
                        onChange={(e) => update(row.key, { label: e.target.value })}
                        onBlur={() => setTouched((t) => ({ ...t, [`${row.key}.label`]: true }))}
                        aria-invalid={!!labelError || undefined}
                        maxLength={60}
                      />
                    </Field>
                    <Field label="Link" htmlFor={`${uid}-${row.key}-href`} error={hrefError}>
                      <Input
                        id={`${uid}-${row.key}-href`}
                        value={row.href}
                        onChange={(e) => update(row.key, { href: e.target.value })}
                        onBlur={() => setTouched((t) => ({ ...t, [`${row.key}.href`]: true }))}
                        aria-invalid={!!hrefError || undefined}
                        inputMode="url"
                        spellCheck={false}
                        className="font-mono text-[0.8125rem]"
                      />
                    </Field>
                    <div className="flex items-center gap-0.5 sm:pt-6">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${name} earlier`}
                      >
                        <span aria-hidden>↑</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => move(index, 1)}
                        disabled={index === rows.length - 1}
                        aria-label={`Move ${name} later`}
                      >
                        <span aria-hidden>↓</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-danger"
                        onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
                        aria-label={`Remove ${name}`}
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-muted">No links yet. Add categories, built-in pages or your own links.</p>
          )}
        </Panel>

        {/* Add */}
        <div className="space-y-6">
          <Panel title="Add a category">
            <div className="space-y-3">
              <Select
                aria-label="Category to add"
                value={categoryChoice}
                onChange={(e) => setCategoryChoice(e.target.value)}
                disabled={full || !categories.length}
              >
                <option value="">{categories.length ? "Choose a category…" : "No categories yet"}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id} disabled={usedHrefs.has(`/category/${c.slug}`)}>
                    {c.name}
                    {usedHrefs.has(`/category/${c.slug}`) ? " (added)" : ""}
                  </option>
                ))}
              </Select>
              <Button size="sm" onClick={addCategory} disabled={full || !categoryChoice}>
                Add category
              </Button>
            </div>
          </Panel>

          <Panel title="Add a page">
            <div className="flex flex-wrap gap-2">
              {BUILT_IN.map((page) => {
                const added = usedHrefs.has(page.href);
                return (
                  <Button
                    key={page.href}
                    size="sm"
                    onClick={() => add({ ...page })}
                    disabled={full || added}
                    aria-label={added ? `${page.label} is already in the navigation` : `Add ${page.label}`}
                  >
                    {added ? `${page.label} ✓` : page.label}
                  </Button>
                );
              })}
            </div>
          </Panel>

          <Panel title="Add a custom link">
            <div className="space-y-3">
              <Field label="Label" htmlFor={`${uid}-custom-label`} error={customErrors.label}>
                <Input
                  id={`${uid}-custom-label`}
                  value={custom.label}
                  onChange={(e) => setCustom((c) => ({ ...c, label: e.target.value }))}
                  disabled={full}
                  maxLength={60}
                />
              </Field>
              <Field
                label="Link"
                htmlFor={`${uid}-custom-href`}
                error={customErrors.href}
                hint="A site path like /tag/bitcoin, or a full https:// address."
              >
                <Input
                  id={`${uid}-custom-href`}
                  value={custom.href}
                  onChange={(e) => setCustom((c) => ({ ...c, href: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustom();
                    }
                  }}
                  disabled={full}
                  inputMode="url"
                  spellCheck={false}
                  className="font-mono text-[0.8125rem]"
                  placeholder="/archive or https://…"
                />
              </Field>
              <Button size="sm" onClick={addCustom} disabled={full}>
                Add link
              </Button>
            </div>
          </Panel>

          {full ? <Notice>The navigation is full ({MAX_ITEMS} links). Remove one to add another.</Notice> : null}
        </div>
      </div>

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save navigation" />
    </form>
  );
}
