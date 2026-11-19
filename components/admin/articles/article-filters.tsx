"use client";

import { useEffect, useId, useState } from "react";
import { PendingIndicator, PendingLink, usePendingNavigation } from "../pending-navigation";
import { Input, Select } from "../ui";

/**
 * Search, category and sort for /admin/articles. The URL is the source of
 * truth: every change navigates (replace, inside a transition) so the server
 * renders the filtered list. Search is debounced while typing.
 */
export function ArticleFilters({
  q,
  category,
  sort,
  categories,
  status,
  baseHref,
}: {
  q: string;
  category: string;
  sort: string;
  categories: { id: string; name: string }[];
  status: string;
  /** Current tab with every filter cleared. */
  baseHref: string;
}) {
  const { navigate } = usePendingNavigation();
  const id = useId();
  const [value, setValue] = useState(q);
  // Re-sync when the URL changes from elsewhere (tabs, "Clear filters"), but not while our own debounced push is in flight.
  const [syncedQ, setSyncedQ] = useState(q);
  const [pushedQ, setPushedQ] = useState(q);
  if (q !== syncedQ) {
    setSyncedQ(q);
    if (q !== pushedQ) setValue(q);
  }

  const build = (patch: { q?: string; category?: string; sort?: string }) => {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    const nq = (patch.q ?? value).trim();
    const nc = patch.category ?? category;
    const ns = patch.sort ?? sort;
    if (nq) params.set("q", nq);
    if (nc) params.set("category", nc);
    if (ns !== "updated") params.set("sort", ns);
    const qs = params.toString();
    return qs ? `/admin/articles?${qs}` : "/admin/articles";
  };

  // Debounced search.
  useEffect(() => {
    if (value.trim() === q) return;
    const t = setTimeout(() => {
      setPushedQ(value.trim());
      navigate(build({ q: value }), { replace: true });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed value should restart the debounce
  }, [value]);

  const hasFilters = !!(q || category || sort !== "updated");

  return (
    <form
      role="search"
      className="flex flex-col gap-3 lg:flex-row lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        setPushedQ(value.trim());
        navigate(build({ q: value }), { replace: true });
      }}
    >
      <div className="min-w-0 flex-1 lg:max-w-md">
        <label htmlFor={`${id}-q`} className="sr-only">
          Search articles
        </label>
        <Input
          id={`${id}-q`}
          type="search"
          placeholder="Search titles, standfirsts and slugs"
          value={value}
          maxLength={100}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
        <div className="min-w-0 sm:w-52">
          <label htmlFor={`${id}-cat`} className="meta mb-1 block">
            Category
          </label>
          <Select id={`${id}-cat`} value={category} onChange={(e) => navigate(build({ category: e.target.value }), { replace: true })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-0 sm:w-44">
          <label htmlFor={`${id}-sort`} className="meta mb-1 block">
            Sort by
          </label>
          <Select id={`${id}-sort`} value={sort} onChange={(e) => navigate(build({ sort: e.target.value }), { replace: true })}>
            <option value="updated">Last updated</option>
            <option value="published">Publish date</option>
            <option value="title">Title, A–Z</option>
            <option value="views">Most viewed</option>
          </Select>
        </div>
      </div>
      <div className="flex items-center gap-4 lg:h-10">
        {hasFilters ? (
          <PendingLink href={baseHref} className="label text-muted underline-offset-4 hover:text-ink hover:underline">
            Clear filters
          </PendingLink>
        ) : null}
        <PendingIndicator />
      </div>
    </form>
  );
}
