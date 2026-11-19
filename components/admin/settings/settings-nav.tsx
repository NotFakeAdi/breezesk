"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/admin/ui";

const LINKS = [
  { href: "/admin/settings/homepage", label: "Homepage" },
  { href: "/admin/settings/navigation", label: "Navigation" },
  { href: "/admin/settings/about", label: "About page" },
  { href: "/admin/settings/social", label: "Social links" },
  { href: "/admin/settings/appearance", label: "Appearance" },
  { href: "/admin/settings/general", label: "General & SEO" },
] as const;

/** Sub-navigation shared by the Website settings pages. */
export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Website settings" className="border-b border-rule-soft">
      <ul className="-mb-px flex gap-x-6 overflow-x-auto">
        {LINKS.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href} className="shrink-0">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "label inline-flex h-11 items-center border-b transition-colors",
                  active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
