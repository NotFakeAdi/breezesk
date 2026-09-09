"use client";

import Clock from "./Clock";
import ThemeToggle from "./ThemeToggle";
import { commands, site } from "@/lib/site";

export default function StatusBar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-hairline bg-bg/92 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1800px] items-center gap-6 px-4 py-2.5 md:px-6">
        <a href="#boot" className="shrink-0 font-medium tracking-tight">
          {site.name}
          <span className="text-signal-ink">//</span>
          <span className="text-muted">term</span>
        </a>

        <nav className="hidden flex-1 items-center gap-5 lg:flex" aria-label="Sections">
          {commands.map((c) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              className="t-key text-faint transition-colors hover:text-signal-ink"
            >
              {c.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-5">
          <span className="hidden items-center gap-2 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-long" />
            <span className="t-key text-faint">online</span>
          </span>
          <span className="hidden text-[0.6875rem] md:inline">
            <Clock />
          </span>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
