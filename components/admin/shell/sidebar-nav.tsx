"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NewArticleNavItem } from "../new-article-button";

/**
 * CMS navigation. `NavMenu` is pure (used as the Suspense fallback with no
 * active item); `ActiveNavMenu` reads the URL to highlight the current page
 * and must sit inside <Suspense> (it uses useSearchParams).
 */

type Item = { label: string; href: string; match: (path: string, status: string | null) => boolean };
/** A collapsible row (Forex, Crypto, Accounts & setup): its pages, optionally in small labelled groups. */
type Section = { label: string; match: (path: string) => boolean; items?: Item[]; groups?: { title: string; items: Item[] }[] };
type Group = { title: string; items: (Item | "new-article")[]; sections?: Section[] };

const prefix = (p: string) => (path: string) => path === p || path.startsWith(`${p}/`);
const TJ = "/admin/trading-journal";
const SHARED_PATHS = ["accounts", "prop-firms", "phases", "rules", "transactions", "daily", "reviews", "instruments", "strategies", "mistakes", "import", "settings"];
const articlesStatus = (s: string | null) => (path: string, status: string | null) =>
  path === "/admin/articles" && (status ?? null) === s;

const GROUPS: Group[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", match: (p: string) => p === "/admin" },
      { label: "Analytics", href: "/admin/analytics", match: prefix("/admin/analytics") },
    ],
  },
  {
    title: "Content",
    items: [
      {
        label: "All articles",
        href: "/admin/articles",
        match: (p: string, s: string | null) => p === "/admin/articles" && (!s || s === "all"),
      },
      { label: "Published", href: "/admin/articles?status=published", match: articlesStatus("published") },
      { label: "Drafts", href: "/admin/articles?status=draft", match: articlesStatus("draft") },
      { label: "Scheduled", href: "/admin/articles?status=scheduled", match: articlesStatus("scheduled") },
      { label: "Archived", href: "/admin/articles?status=archived", match: articlesStatus("archived") },
      "new-article",
    ],
  },
  {
    title: "Organization",
    items: [
      { label: "Categories", href: "/admin/categories", match: prefix("/admin/categories") },
      { label: "Tags", href: "/admin/tags", match: prefix("/admin/tags") },
    ],
  },
  {
    title: "Media",
    items: [{ label: "Library", href: "/admin/media", match: prefix("/admin/media") }],
  },
  {
    title: "Trading journal",
    items: [{ label: "Overview", href: TJ, match: (p: string) => p === TJ }],
    sections: [
      {
        label: "Forex",
        match: prefix(`${TJ}/forex`),
        items: [
          { label: "Dashboard", href: `${TJ}/forex`, match: (p: string) => p === `${TJ}/forex` },
          { label: "Trades", href: `${TJ}/forex/trades`, match: (p: string) => prefix(`${TJ}/forex/trades`)(p) && p !== `${TJ}/forex/trades/new` },
          { label: "New trade", href: `${TJ}/forex/trades/new`, match: (p: string) => p === `${TJ}/forex/trades/new` },
          { label: "Calendar", href: `${TJ}/forex/calendar`, match: prefix(`${TJ}/forex/calendar`) },
          { label: "Analytics", href: `${TJ}/forex/analytics`, match: prefix(`${TJ}/forex/analytics`) },
        ],
      },
      {
        label: "Crypto",
        match: prefix(`${TJ}/crypto`),
        items: [
          { label: "Dashboard", href: `${TJ}/crypto`, match: (p: string) => p === `${TJ}/crypto` },
          { label: "Trades", href: `${TJ}/crypto/trades`, match: (p: string) => prefix(`${TJ}/crypto/trades`)(p) && p !== `${TJ}/crypto/trades/new` },
          { label: "New trade", href: `${TJ}/crypto/trades/new`, match: (p: string) => p === `${TJ}/crypto/trades/new` },
          { label: "Calendar", href: `${TJ}/crypto/calendar`, match: prefix(`${TJ}/crypto/calendar`) },
          { label: "Analytics", href: `${TJ}/crypto/analytics`, match: prefix(`${TJ}/crypto/analytics`) },
        ],
      },
      {
        label: "Accounts & setup",
        match: (p: string) => SHARED_PATHS.some((s) => prefix(`${TJ}/${s}`)(p)),
        groups: [
          {
            title: "Accounts",
            items: [
              { label: "Trading accounts", href: `${TJ}/accounts`, match: prefix(`${TJ}/accounts`) },
              { label: "Prop firms", href: `${TJ}/prop-firms`, match: prefix(`${TJ}/prop-firms`) },
              { label: "Challenge phases", href: `${TJ}/phases`, match: prefix(`${TJ}/phases`) },
              { label: "Account rules", href: `${TJ}/rules`, match: prefix(`${TJ}/rules`) },
              { label: "Purchases & payouts", href: `${TJ}/transactions`, match: prefix(`${TJ}/transactions`) },
            ],
          },
          {
            title: "Reviews",
            items: [
              { label: "Daily journal", href: `${TJ}/daily`, match: prefix(`${TJ}/daily`) },
              { label: "Weekly reviews", href: `${TJ}/reviews/weekly`, match: prefix(`${TJ}/reviews/weekly`) },
              { label: "Monthly reviews", href: `${TJ}/reviews/monthly`, match: prefix(`${TJ}/reviews/monthly`) },
            ],
          },
          {
            title: "Setup",
            items: [
              { label: "Instruments", href: `${TJ}/instruments`, match: prefix(`${TJ}/instruments`) },
              { label: "Strategies & setups", href: `${TJ}/strategies`, match: prefix(`${TJ}/strategies`) },
              { label: "Mistake tags", href: `${TJ}/mistakes`, match: prefix(`${TJ}/mistakes`) },
              { label: "Import / export", href: `${TJ}/import`, match: prefix(`${TJ}/import`) },
              { label: "Journal settings", href: `${TJ}/settings`, match: prefix(`${TJ}/settings`) },
            ],
          },
        ],
      },
    ],
  },
  {
    title: "Website",
    items: [
      { label: "Homepage", href: "/admin/settings/homepage", match: prefix("/admin/settings/homepage") },
      { label: "Navigation", href: "/admin/settings/navigation", match: prefix("/admin/settings/navigation") },
      { label: "About page", href: "/admin/settings/about", match: prefix("/admin/settings/about") },
      { label: "Social links", href: "/admin/settings/social", match: prefix("/admin/settings/social") },
      { label: "Appearance", href: "/admin/settings/appearance", match: prefix("/admin/settings/appearance") },
      { label: "General", href: "/admin/settings/general", match: prefix("/admin/settings/general") },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Account", href: "/admin/account", match: prefix("/admin/account") },
      { label: "Security", href: "/admin/security", match: prefix("/admin/security") },
    ],
  },
];

export function NavMenu({ pathname, status }: { pathname: string | null; status: string | null }) {
  return (
    <nav aria-label="CMS" className="space-y-6">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="meta mb-2 pl-3.5">{group.title}</p>
          <ul className="space-y-px">
            {group.items.map((item) =>
              item === "new-article" ? (
                <li key="new-article">
                  <NewArticleNavItem />
                </li>
              ) : (
                <li key={item.href}>
                  <NavLink item={item} active={pathname !== null && item.match(pathname, status)} />
                </li>
              ),
            )}
            {group.sections?.map((section) => (
              <li key={section.label}>
                <NavSection section={section} pathname={pathname} status={status} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * One collapsible row. It's open while you're on one of its pages, opens
 * on hover (mouse) or click, and the chevron button pins it open or shut.
 */
function NavSection({ section, pathname, status }: { section: Section; pathname: string | null; status: string | null }) {
  const current = pathname !== null && section.match(pathname);
  const [pinned, setPinned] = useState<boolean | null>(null);
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = pinned ?? (current || hovered);
  const id = useId();

  const hover = (next: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHovered(next), next ? 120 : 250);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const link = (item: Item) => (
    <li key={item.href}>
      <NavLink item={item} active={pathname !== null && item.match(pathname, status)} nested />
    </li>
  );

  return (
    <div
      onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && hover(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setPinned(!open)}
        className={
          "flex w-full items-center justify-between border-l-2 py-1.5 pl-3 pr-2 text-left text-sm transition-colors " +
          (current ? "border-ink font-medium text-ink" : "border-transparent text-ink-2 hover:border-rule-soft hover:text-ink")
        }
      >
        {section.label}
        <svg aria-hidden viewBox="0 0 12 12" className={`size-3 text-muted transition-transform ${open ? "rotate-90" : ""}`}>
          <path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      <div id={id} hidden={!open} className="mb-2 ml-3.5 mt-0.5 border-l border-rule-soft">
        {section.items ? <ul className="space-y-px">{section.items.map(link)}</ul> : null}
        {section.groups?.map((g) => (
          <div key={g.title} className="mt-2 first:mt-1">
            <p className="meta mb-1 pl-3 text-[0.6875rem]">{g.title}</p>
            <ul className="space-y-px">{g.items.map(link)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function NavLink({ item, active, nested = false }: { item: Item; active: boolean; nested?: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={
        `flex items-center border-l-2 py-1.5 pr-2 text-sm transition-colors ${nested ? "-ml-px pl-3" : "pl-3"} ` +
        (active ? "border-ink font-medium text-ink" : "border-transparent text-ink-2 hover:border-rule-soft hover:text-ink")
      }
    >
      {item.label}
    </Link>
  );
}

export function ActiveNavMenu() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return <NavMenu pathname={pathname} status={searchParams.get("status")} />;
}
