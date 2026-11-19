"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/admin/toast";
import { Badge, Button, ConfirmDialog, cx, Dialog, EmptyState, Notice } from "@/components/admin/ui";
import type { AdminSection, ArticleRef, CategoryOption } from "@/lib/admin/homepage";
import {
  createDefaultLayoutAction,
  deleteSectionAction,
  reorderSectionsAction,
  resetHomepageLayoutAction,
  setSectionEnabledAction,
} from "@/lib/admin/homepage-actions";
import {
  DEFAULT_SECTIONS,
  isSectionType,
  parseSectionConfig,
  SECTION_META,
  SECTION_TYPES,
  type SectionType,
} from "@/lib/homepage/schema";
import { SectionDialog, type SectionDialogTarget } from "./section-dialog";
import { Switch } from "./switch";

type Summary = { text: string; warning?: boolean };

function clip(text: string, max = 90) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function summarize(
  section: AdminSection,
  categories: Map<string, string>,
  articles: Record<string, ArticleRef>,
): Summary {
  if (!isSectionType(section.type)) {
    return { text: `Unsupported section type “${section.type}”. It is not shown on the homepage.`, warning: true };
  }
  const categoryName = (id: string | null) => (id ? (categories.get(id) ?? null) : null);
  switch (section.type) {
    case "masthead": {
      const c = parseSectionConfig("masthead", section.config);
      if (c.style === "wordmark") {
        return {
          text: ["Wordmark", c.intro ? `“${clip(c.intro, 70)}”` : "tagline", c.showIssueLine ? "issue line" : null].filter(Boolean).join(" · "),
        };
      }
      return {
        text: ["Hero", c.headline ? `“${clip(c.headline.replace(/\*/g, ""), 70)}”` : "tagline as headline", c.showIssueLine ? "issue line" : null]
          .filter(Boolean)
          .join(" · "),
      };
    }
    case "categories":
      return { text: "Not shown: the header already lists every section. Safe to delete.", warning: true };
    case "featured": {
      const c = parseSectionConfig("featured", section.config);
      if (!c.articleId) return { text: "Latest featured article (automatic)" };
      const article = articles[c.articleId];
      if (!article) return { text: "Pinned article no longer exists — the latest featured article shows instead", warning: true };
      if (article.status !== "published")
        return { text: `Pinned: ${article.title || "Untitled"} — not published, so the latest featured article shows instead`, warning: true };
      return { text: `Pinned: ${article.title || "Untitled"}` };
    }
    case "grid": {
      const c = parseSectionConfig("grid", section.config);
      const name = categoryName(c.categoryId);
      if (c.categoryId && !name) return { text: `${c.count} articles · category no longer exists`, warning: true };
      return { text: `${c.count} latest articles · ${name ?? "all categories"}` };
    }
    case "list": {
      const c = parseSectionConfig("list", section.config);
      return { text: `${c.count} most recent articles, numbered` };
    }
    case "collection": {
      const c = parseSectionConfig("collection", section.config);
      if (!c.articleIds.length) return { text: "No articles chosen yet — the section stays empty", warning: true };
      const hidden = c.articleIds.filter((id) => articles[id] && articles[id].status !== "published").length;
      const parts = [
        `${c.articleIds.length} article${c.articleIds.length === 1 ? "" : "s"}`,
        hidden ? `${hidden} not published (hidden)` : null,
        c.description ? clip(c.description, 60) : null,
      ].filter(Boolean);
      return { text: parts.join(" · "), warning: hidden > 0 };
    }
    case "category": {
      const c = parseSectionConfig("category", section.config);
      const name = categoryName(c.categoryId);
      if (!c.categoryId) return { text: "No category chosen — the section stays empty", warning: true };
      if (!name) return { text: "The chosen category no longer exists", warning: true };
      return { text: `${c.count} latest from ${name}` };
    }
    case "quote": {
      const c = parseSectionConfig("quote", section.config);
      if (!c.text) return { text: "No quote text yet", warning: true };
      return { text: `“${clip(c.text, 80)}”${c.attribution ? ` — ${c.attribution}` : ""}` };
    }
    case "about": {
      const c = parseSectionConfig("about", section.config);
      return { text: `${c.text ? clip(c.text, 70) : "No text yet"} · link: “${c.linkLabel}”`, warning: !c.text };
    }
    case "ticker": {
      const c = parseSectionConfig("ticker", section.config);
      const source = { both: "sections and popular tags", categories: "sections", tags: "popular tags" }[c.source];
      return { text: `Up to ${c.count} ${source}, looping` };
    }
    case "numbers": {
      const c = parseSectionConfig("numbers", section.config);
      return { text: ["Stories, sections, words and reading time", c.intro ? clip(c.intro, 50) : null].filter(Boolean).join(" · ") };
    }
    case "statement": {
      const c = parseSectionConfig("statement", section.config);
      if (!c.text) return { text: "No statement yet — the section stays empty", warning: true };
      return { text: `${c.kicker ? `${c.kicker}: ` : ""}“${clip(c.text, 80)}”` };
    }
    case "popular": {
      const c = parseSectionConfig("popular", section.config);
      const period = { 7: "7 days", 30: "30 days", 90: "90 days", 365: "year" }[c.days];
      return { text: `Top ${c.count} by reads over the last ${period} · hidden until there are reads` };
    }
    case "faq": {
      const c = parseSectionConfig("faq", section.config);
      return { text: `Up to ${c.count} questions from the About page` };
    }
    case "follow": {
      const c = parseSectionConfig("follow", section.config);
      return { text: [c.text ? clip(c.text, 60) : "Default invitation", "RSS address", c.showSocial ? "social links" : null].filter(Boolean).join(" · ") };
    }
  }
}

/**
 * Homepage layout editor: the ordered list of `homepage_sections` with
 * show/hide, reorder, edit, add, delete and reset. Every change is persisted
 * immediately (there is no separate Save step).
 */
export function HomepageEditor({
  initialSections,
  categories,
  initialArticles,
}: {
  initialSections: AdminSection[];
  categories: CategoryOption[];
  initialArticles: ArticleRef[];
}) {
  const toast = useToast();
  const [sections, setSections] = useState(initialSections);
  const [articles, setArticles] = useState<Record<string, ArticleRef>>(() =>
    Object.fromEntries(initialArticles.map((a) => [a.id, a])),
  );
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<{ key: number; target: SectionDialogTarget } | null>(null);
  const [dialogCount, setDialogCount] = useState(0);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<AdminSection | null>(null);
  const [resetting, setResetting] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const visibleCount = sections.filter((s) => s.enabled && isSectionType(s.type)).length;

  function openEditor(target: SectionDialogTarget) {
    // A fresh key per opening so the dialog starts from the saved values.
    setEditing({ key: dialogCount, target });
    setDialogCount((n) => n + 1);
  }

  function sectionName(section: AdminSection) {
    const label = isSectionType(section.type) ? SECTION_META[section.type].label : section.type;
    return section.title ? `${label} “${section.title}”` : label;
  }

  function createDefault() {
    startTransition(async () => {
      const res = await createDefaultLayoutAction();
      if (!res.ok) return toast.show(res.error, "error");
      setSections(res.data);
      toast.show("Homepage layout created", "success");
    });
  }

  function reset() {
    startTransition(async () => {
      const res = await resetHomepageLayoutAction();
      setResetting(false);
      if (!res.ok) return toast.show(res.error, "error");
      setSections(res.data);
      toast.show("Homepage reset to the default layout", "success");
    });
  }

  function remove(section: AdminSection) {
    startTransition(async () => {
      const res = await deleteSectionAction(section.id);
      setDeleting(null);
      if (!res.ok) return toast.show(res.error, "error");
      setSections(res.data);
      toast.show("Section deleted", "success");
    });
  }

  function toggle(section: AdminSection, enabled: boolean) {
    const previous = sections;
    setSections((list) => list.map((s) => (s.id === section.id ? { ...s, enabled } : s)));
    startTransition(async () => {
      const res = await setSectionEnabledAction(section.id, enabled);
      if (!res.ok) {
        setSections(previous);
        return toast.show(res.error, "error");
      }
      setSections(res.data);
      toast.show(enabled ? "Section shown on the homepage" : "Section hidden from the homepage", "success");
    });
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const previous = sections;
    const next = [...sections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSections(next);
    setAnnouncement(`${sectionName(item)} moved to position ${target + 1} of ${next.length}.`);
    // Keep keyboard focus on the moved row's control.
    requestAnimationFrame(() => {
      const preferred = document.getElementById(`move-${delta < 0 ? "up" : "down"}-${item.id}`) as HTMLButtonElement | null;
      const fallback = document.getElementById(`move-${delta < 0 ? "down" : "up"}-${item.id}`) as HTMLButtonElement | null;
      (preferred && !preferred.disabled ? preferred : fallback)?.focus();
    });
    startTransition(async () => {
      const res = await reorderSectionsAction(next.map((s) => s.id));
      if (!res.ok) {
        setSections(previous);
        return toast.show(res.error, "error");
      }
      setSections(res.data);
    });
  }

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="primary" onClick={() => setAdding(true)} disabled={pending}>
        Add section
      </Button>
      <Button variant="ghost" onClick={() => setResetting(true)} disabled={pending}>
        Reset to default layout
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {sections.length === 0 ? (
        <EmptyState
          title="Using the built-in layout"
          description={
            <>
              No homepage layout has been saved yet, so the public homepage shows the default:{" "}
              {DEFAULT_SECTIONS.map((s) => SECTION_META[s.type].label.toLowerCase()).join(", ")}. Create the layout
              to reorder, edit, hide or add sections.
            </>
          }
          action={
            <Button variant="primary" onClick={createDefault} loading={pending}>
              Create default layout
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {sections.length} section{sections.length === 1 ? "" : "s"} · {visibleCount} shown. Changes are saved
              immediately and appear on the homepage straight away.
            </p>
            {toolbar}
          </div>

          {visibleCount === 0 ? (
            <Notice tone="warning">
              Every section is hidden, so the homepage is currently empty. Show at least one section.
            </Notice>
          ) : null}

          <ol className="border-t border-ink" aria-label="Homepage sections, in order">
            {sections.map((section, index) => {
              const known = isSectionType(section.type);
              const label = known ? SECTION_META[section.type as SectionType].label : "Unknown section";
              const summary = summarize(section, categoryNames, articles);
              const name = sectionName(section);
              return (
                <li
                  key={section.id}
                  className={cx(
                    "grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-b border-rule-soft py-4 md:grid-cols-[2.5rem_minmax(0,1fr)_auto] md:items-center md:gap-x-5",
                    !section.enabled && "bg-paper-2/60",
                  )}
                >
                  <span className="meta tabular pt-0.5 md:pt-0">{String(index + 1).padStart(2, "0")}</span>
                  <div className={cx("min-w-0", !section.enabled && "opacity-60")}>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="label text-muted">{label}</span>
                      {!section.enabled ? <Badge tone="archived">Hidden</Badge> : null}
                    </p>
                    <p className="headline mt-1 truncate text-xl">
                      {section.title || <span className="text-muted italic">No heading</span>}
                    </p>
                    <p className={cx("mt-1 truncate text-[0.8125rem]", summary.warning ? "text-accent" : "text-muted")}>
                      {summary.text}
                    </p>
                  </div>
                  <div className="col-span-2 mt-3 flex flex-wrap items-center gap-1 md:col-span-1 md:mt-0">
                    <span className="mr-2 inline-flex items-center gap-2">
                      <Switch
                        checked={section.enabled}
                        onChange={(enabled) => toggle(section, enabled)}
                        label={`Show ${name} on the homepage`}
                        disabled={pending || !known}
                      />
                      <span className="meta w-12" aria-hidden>
                        {section.enabled ? "Shown" : "Hidden"}
                      </span>
                    </span>
                    <Button
                      id={`move-up-${section.id}`}
                      size="sm"
                      variant="ghost"
                      onClick={() => move(index, -1)}
                      disabled={pending || index === 0}
                      aria-label={`Move ${name} up`}
                    >
                      <span aria-hidden>↑</span>
                    </Button>
                    <Button
                      id={`move-down-${section.id}`}
                      size="sm"
                      variant="ghost"
                      onClick={() => move(index, 1)}
                      disabled={pending || index === sections.length - 1}
                      aria-label={`Move ${name} down`}
                    >
                      <span aria-hidden>↓</span>
                    </Button>
                    {known ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          openEditor({ mode: "edit", section: { ...section, type: section.type as SectionType } })
                        }
                        disabled={pending}
                        aria-label={`Edit ${name}`}
                      >
                        Edit
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      onClick={() => setDeleting(section)}
                      disabled={pending}
                      aria-label={`Delete ${name}`}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <Dialog
        open={adding}
        onClose={() => setAdding(false)}
        size="lg"
        title="Add a section"
        description="New sections are added at the bottom of the homepage. Move them into place afterwards."
      >
        <ul className="grid gap-px border border-rule-soft bg-rule-soft sm:grid-cols-2">
          {SECTION_TYPES.filter((type) => type !== "categories").map((type) => (
            <li key={type} className="bg-paper">
              <button
                type="button"
                onClick={() => {
                  setAdding(false);
                  openEditor({ mode: "create", type });
                }}
                className="block size-full px-4 py-4 text-left transition-colors hover:bg-paper-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                <span className="label text-ink">{SECTION_META[type].label}</span>
                <span className="mt-1.5 block text-[0.8125rem] leading-snug text-muted">
                  {SECTION_META[type].description}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>

      {editing ? (
        <SectionDialog
          key={editing.key}
          target={editing.target}
          categories={categories}
          articles={articles}
          onClose={() => setEditing(null)}
          onSaved={({ sections: list, picked }) => {
            setSections(list);
            if (picked.length) setArticles((map) => ({ ...map, ...Object.fromEntries(picked.map((a) => [a.id, a])) }));
            setEditing(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove(deleting)}
        loading={pending}
        title="Delete this section?"
        confirmLabel="Delete section"
        description={
          deleting ? (
            <>
              {sectionName(deleting)} will be removed from the homepage. This cannot be undone
              {sections.length === 1
                ? ". With no sections left, the homepage falls back to the built-in default layout."
                : "."}
            </>
          ) : null
        }
      />

      <ConfirmDialog
        open={resetting}
        onClose={() => setResetting(false)}
        onConfirm={reset}
        loading={pending}
        title="Reset to the default layout?"
        confirmLabel="Reset layout"
        description={`All ${sections.length} current section${sections.length === 1 ? "" : "s"} will be replaced by the default layout. Headings, quotes, collections and pinned articles you set up will be lost.`}
      />
    </div>
  );
}
