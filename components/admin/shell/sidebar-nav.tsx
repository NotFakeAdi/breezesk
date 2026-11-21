"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { NewArticleNavItem } from "../new-article-button";

/**
 * CMS navigation. `NavMenu` is pure (used as the Suspense fallback with no
 * active item); `ActiveNavMenu` reads the URL to highlight the current page
 * and must sit inside <Suspense> (it uses useSearchParams).
 */

type Item = { label: string; href: string; match: (path: string, status: string | null) => boolean };
type Group = { title: string; items: (Item | "new-article")[] };

const prefix = (p: string) => (path: string) => path === p || path.startsWith(`${p}/`);
const TJ = "/admin/trading-journal";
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
    items: [{ label: "Journal overview", href: TJ, match: (p: string) => p === TJ }],
  },
  {
    title: "Forex · EURUSD",
    items: [
      { label: "EURUSD dashboard", href: `${TJ}/forex`, match: (p: string) => p === `${TJ}/forex` },
      { label: "EURUSD trades", href: `${TJ}/forex/trades`, match: prefix(`${TJ}/forex/trades`) },
      { label: "EURUSD calendar", href: `${TJ}/forex/calendar`, match: prefix(`${TJ}/forex/calendar`) },
      { label: "EURUSD analytics", href: `${TJ}/forex/analytics`, match: prefix(`${TJ}/forex/analytics`) },
    ],
  },
  {
    title: "Crypto",
    items: [
      { label: "Crypto dashboard", href: `${TJ}/crypto`, match: (p: string) => p === `${TJ}/crypto` },
      { label: "Crypto trades", href: `${TJ}/crypto/trades`, match: prefix(`${TJ}/crypto/trades`) },
      { label: "Crypto calendar", href: `${TJ}/crypto/calendar`, match: prefix(`${TJ}/crypto/calendar`) },
      { label: "Crypto analytics", href: `${TJ}/crypto/analytics`, match: prefix(`${TJ}/crypto/analytics`) },
    ],
  },
  {
    title: "Account management",
    items: [
      { label: "Prop firms", href: `${TJ}/prop-firms`, match: prefix(`${TJ}/prop-firms`) },
      { label: "Trading accounts", href: `${TJ}/accounts`, match: prefix(`${TJ}/accounts`) },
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
    title: "Journal setup",
    items: [
      { label: "Strategies & setups", href: `${TJ}/strategies`, match: prefix(`${TJ}/strategies`) },
      { label: "Trading instruments", href: `${TJ}/instruments`, match: prefix(`${TJ}/instruments`) },
      { label: "Mistake tags", href: `${TJ}/mistakes`, match: prefix(`${TJ}/mistakes`) },
      { label: "Import / export", href: `${TJ}/import`, match: prefix(`${TJ}/import`) },
      { label: "Journal settings", href: `${TJ}/settings`, match: prefix(`${TJ}/settings`) },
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
          </ul>
        </div>
      ))}
    </nav>
  );
}

function NavLink({ item, active }: { item: Item; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={
        "flex items-center border-l-2 py-1.5 pl-3 pr-2 text-sm transition-colors " +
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
