"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, Input, Spinner } from "@/components/admin/ui";
import type { ArticleRef } from "@/lib/admin/homepage";
import { searchPublishedArticlesAction } from "@/lib/admin/homepage-actions";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function articleMeta(article: Pick<ArticleRef, "publishedAt" | "categoryName" | "status">): string {
  const parts = [
    article.status !== "published" ? `Not published (${article.status})` : null,
    article.publishedAt ? dateFormat.format(new Date(article.publishedAt)) : null,
    article.categoryName,
  ].filter(Boolean);
  return parts.join(" · ");
}

/**
 * Searches published articles (latest first when the query is empty) and
 * reports the one the editor picks. Used by the featured and collection
 * section dialogs.
 */
export function ArticlePicker({
  onPick,
  selectedIds = [],
  disabled,
  actionLabel = "Choose",
  label = "Find a published article",
}: {
  onPick: (article: ArticleRef) => void;
  selectedIds?: string[];
  disabled?: boolean;
  actionLabel?: string;
  label?: string;
}) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ArticleRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    const request = ++requestRef.current;
    const timer = setTimeout(
      async () => {
        setLoading(true);
        const res = await searchPublishedArticlesAction(query);
        if (request !== requestRef.current) return; // a newer search is in flight
        setLoading(false);
        if (res.ok) {
          setResults(res.data);
          setError(null);
        } else {
          setError(res.error);
        }
      },
      query ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="label text-ink">
        {label}
      </label>
      <Input
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by title, excerpt or slug"
        autoComplete="off"
        disabled={disabled}
      />
      <div aria-live="polite" className="sr-only">
        {loading ? "Searching…" : `${results.length} article${results.length === 1 ? "" : "s"} found`}
      </div>
      <div className="max-h-64 overflow-y-auto border border-rule-soft">
        {error ? (
          <p className="px-3 py-4 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : loading && !results.length ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : !results.length ? (
          <p className="px-3 py-4 text-sm text-muted">
            {query ? "No published articles match that search." : "There are no published articles yet."}
          </p>
        ) : (
          <ul className="divide-y divide-rule-soft">
            {results.map((article) => {
              const chosen = selectedIds.includes(article.id);
              return (
                <li key={article.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-[1.0625rem] leading-snug text-ink">
                      {article.title || "Untitled"}
                    </p>
                    <p className="meta mt-0.5 truncate">{articleMeta(article)}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={chosen ? "ghost" : "secondary"}
                    disabled={chosen || disabled}
                    onClick={() => onPick(article)}
                    aria-label={chosen ? `${article.title} is already chosen` : `${actionLabel} “${article.title}”`}
                  >
                    {chosen ? "Chosen" : actionLabel}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
