"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cx, Spinner } from "@/components/admin/ui";
import { Icon } from "../../icons";
import type { TaxonomyItem } from "../model";

type Option = { kind: "tag"; tag: TaxonomyItem } | { kind: "create"; name: string };

/**
 * Multi-select tags with type-to-create (combobox pattern). Enter or comma
 * picks the highlighted suggestion or creates the typed tag.
 */
export function TagInput({
  allTags,
  value,
  onChange,
  onCreate,
  max = 20,
}: {
  allTags: TaxonomyItem[];
  value: string[];
  onChange: (ids: string[]) => void;
  onCreate: (name: string) => Promise<TaxonomyItem | null>;
  max?: number;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);

  const byId = new Map(allTags.map((t) => [t.id, t]));
  const selected = value.map((v) => byId.get(v)).filter((t): t is TaxonomyItem => !!t);
  const q = query.trim().toLowerCase();
  const suggestions = allTags.filter((t) => !value.includes(t.id) && (!q || t.name.toLowerCase().includes(q))).slice(0, 8);
  const exact = allTags.some((t) => t.name.toLowerCase() === q);
  const options: Option[] = [
    ...suggestions.map((tag) => ({ kind: "tag" as const, tag })),
    ...(q && !exact ? [{ kind: "create" as const, name: query.trim().replace(/\s+/g, " ").slice(0, 50) }] : []),
  ];
  const activeIndex = options.length ? Math.min(active, options.length - 1) : -1;
  const full = value.length >= max;
  const showList = open && !full && options.length > 0;

  async function choose(option: Option) {
    if (full || creating) return;
    if (option.kind === "tag") {
      onChange([...value, option.tag.id]);
    } else {
      setCreating(true);
      const created = await onCreate(option.name);
      setCreating(false);
      if (created && !value.includes(created.id)) onChange([...value, created.id]);
    }
    setQuery("");
    setActive(0);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (options.length ? (a + 1) % options.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (options.length ? (a - 1 + options.length) % options.length : 0));
    } else if (e.key === "Enter" || (e.key === "," && query.trim())) {
      e.preventDefault();
      if ((showList || query.trim()) && activeIndex >= 0) void choose(options[activeIndex]);
    } else if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="label text-ink">
        Tags
      </label>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 border border-rule-soft bg-paper p-1.5 focus-within:border-ink">
        {selected.map((tag) => (
          <span key={tag.id} className="inline-flex h-7 items-center gap-1 border border-ink pl-2 font-sans text-xs text-ink">
            {tag.name}
            <button
              type="button"
              aria-label={`Remove tag ${tag.name}`}
              onClick={() => onChange(value.filter((v) => v !== tag.id))}
              className="flex h-full w-6 items-center justify-center hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Icon name="close" size={10} />
            </button>
          </span>
        ))}
        <input
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined}
          value={query}
          disabled={full}
          readOnly={creating}
          aria-busy={creating || undefined}
          maxLength={50}
          placeholder={full ? `Up to ${max} tags` : selected.length ? "Add another…" : "Add tags…"}
          onChange={(e) => {
            setQuery(e.target.value.replace(/,/g, ""));
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 font-sans text-sm text-ink placeholder:text-muted/70 focus:outline-none disabled:opacity-60"
        />
        {creating ? <Spinner className="mr-1" /> : null}
      </div>
      {showList ? (
        <ul id={`${id}-list`} role="listbox" aria-label="Tag suggestions" className="max-h-56 overflow-y-auto border border-ink bg-paper py-1">
          {options.map((option, i) => (
            <li
              key={option.kind === "tag" ? option.tag.id : `create-${option.name}`}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => void choose(option)}
              className={cx(
                "cursor-pointer px-3 py-1.5 font-sans text-sm",
                i === activeIndex ? "bg-ink text-paper" : "text-ink",
              )}
            >
              {option.kind === "tag" ? (
                option.tag.name
              ) : (
                <>
                  Create <strong className="font-semibold">“{option.name}”</strong>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-[0.8125rem] text-muted">Press Enter or comma to add. New tags are created automatically.</p>
    </div>
  );
}
