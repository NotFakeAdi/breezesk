"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Clock from "./Clock";
import { boot, desks, notes, videos, channel, socials, site } from "@/lib/site";

/**
 * A working shell.
 *
 * Not a terminal-themed hero — an actual REPL over the site's own content.
 * Commands, history, tab completion, the lot. The scrollable sections below
 * remain the fallback for anyone who would rather not type.
 */

type Block = { id: number; cmd: string | null; body: React.ReactNode };

const PROMPT = "breezesk@markets:~$";

export default function Shell() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [hIndex, setHIndex] = useState<number | null>(null);
  const [booted, setBooted] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);

  const push = useCallback((cmd: string | null, body: React.ReactNode) => {
    setBlocks((b) => [...b, { id: nextId.current++, cmd, body }]);
  }, []);

  /* ---------------- commands ---------------- */

  const setTheme = (t: "dark" | "light") => {
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("breezesk-theme", t);
    } catch {
      /* private mode — the choice just won't persist */
    }
  };

  const run = useCallback(
    (raw: string) => {
      const [name, ...args] = raw.trim().split(/\s+/);
      const cmd = name.toLowerCase();

      switch (cmd) {
        case "help":
          return (
            <Table
              rows={COMMANDS.map((c) => [c.name, c.help])}
              cols={["command", "what it does"]}
            />
          );

        case "whoami":
          return (
            <div className="space-y-1">
              <p className="text-fg">{site.name}</p>
              <p className="text-muted">{site.role}</p>
              <p className="mt-3 max-w-[62ch] text-muted">
                Four desks, one book. Decide with incomplete information, size
                the bet, take the hit when you&rsquo;re wrong, show up again
                tomorrow.
              </p>
            </div>
          );

        case "desks":
        case "ls":
          return (
            <Table
              cols={["sym", "desk", "state", "note"]}
              rows={desks.map((d) => [
                d.sym,
                d.desk,
                d.status.toLowerCase(),
                d.note,
              ])}
            />
          );

        case "lore":
        case "cat":
          return (
            <div className="space-y-2">
              {notes.map((n, i) => (
                <p key={n.id} className="max-w-[76ch]">
                  <span className="text-faint">
                    [{String(i + 1).padStart(2, "0")}] {n.date}
                  </span>{" "}
                  <span className="text-fg">{n.text}</span>{" "}
                  <span className="text-faint">({n.views} views)</span>
                </p>
              ))}
              <p className="pt-1 text-faint">
                see them as posted at{" "}
                <a
                  href="#lore"
                  className="text-signal-ink underline underline-offset-4"
                >
                  #lore
                </a>
              </p>
            </div>
          );

        case "channel":
          return (
            <div className="space-y-2">
              <p>
                <span className="text-faint">status</span>{" "}
                <span className="text-signal-ink">{channel.status}</span>
              </p>
              <p className="max-w-[70ch] text-muted">{channel.line}</p>
              <Table
                cols={["kind", "state", "title"]}
                rows={videos.map((v) => [v.kind, v.status, v.title])}
              />
            </div>
          );

        case "links":
        case "socials":
          return (
            <Table
              cols={["platform", "handle", "state"]}
              rows={socials.map((s) => [
                s.label.toLowerCase(),
                s.handle,
                s.live ? "live" : "offline",
              ])}
            />
          );

        case "subscribe":
          return (
            <p className="text-muted">
              the form is at{" "}
              <a
                href="#subscribe"
                className="text-signal-ink underline underline-offset-4"
              >
                #subscribe
              </a>
              . no spam, no signals group.
            </p>
          );

        case "theme": {
          const t = args[0]?.toLowerCase();
          if (t === "dark" || t === "light") {
            setTheme(t);
            return <p className="text-muted">theme set to {t}</p>;
          }
          return (
            <p className="text-short">usage: theme &lt;dark|light&gt;</p>
          );
        }

        case "date":
          return (
            <p className="text-muted">
              {new Date().toUTCString()}
            </p>
          );

        case "clear":
          return "CLEAR";

        case "":
          return null;

        default:
          return (
            <p className="text-short">
              command not found: {cmd} — try <span className="text-fg">help</span>
            </p>
          );
      }
    },
    []
  );

  /* ---------------- boot ---------------- */

  useEffect(() => {
    let cancelled = false;
    let i = 0;
    const tick = () => {
      if (cancelled) return;
      if (i < boot.length) {
        const line = boot[i++];
        push(null, <p className="text-faint">&gt; {line}</p>);
        window.setTimeout(tick, 160);
      } else {
        setBooted(true);
        push(
          null,
          <p className="pt-2 text-muted">
            type <span className="text-signal-ink">help</span> to list commands,
            or scroll for the long version.
          </p>
        );
      }
    };
    const start = window.setTimeout(tick, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
    };
  }, [push]);

  /* ---------------- input ---------------- */

  const execute = useCallback(
    (raw: string) => {
      setInput("");
      setHIndex(null);
      if (raw.trim()) setHistory((h) => [...h, raw.trim()]);

      const out = run(raw);
      if (out === "CLEAR") {
        setBlocks([]);
        return;
      }
      push(raw, out);
    },
    [push, run]
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    execute(input);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Handled explicitly rather than left to the form's implicit submission,
    // which does not fire reliably for a form whose only control is a text
    // input. preventDefault also stops this double-firing with onSubmit.
    if (e.key === "Enter") {
      e.preventDefault();
      execute(input);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      const idx = hIndex === null ? history.length - 1 : Math.max(0, hIndex - 1);
      setHIndex(idx);
      setInput(history[idx]);
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (hIndex === null) return;
      const idx = hIndex + 1;
      if (idx >= history.length) {
        setHIndex(null);
        setInput("");
      } else {
        setHIndex(idx);
        setInput(history[idx]);
      }
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const hit = COMMANDS.find((c) => c.name.startsWith(input.trim()));
      if (hit && input.trim()) setInput(hit.name);
    }
  };

  // Keep the newest output in view without moving the page itself.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [blocks]);

  return (
    <section
      id="boot"
      className="flex min-h-svh flex-col pt-[2.85rem]"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col px-4 md:px-6">
        {/* header strip */}
        <div className="flex items-center justify-between border-b border-hairline py-2.5">
          <span className="t-key text-faint">interactive shell</span>
          <span className="t-key text-faint">
            <Clock />
          </span>
        </div>

        {/* output */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto py-6"
          style={{ maxHeight: "calc(100svh - 11rem)" }}
        >
          {blocks.map((b) => (
            <div key={b.id} className="mb-2.5">
              {b.cmd !== null && (
                <p className="text-muted">
                  <span className="text-signal-ink">{PROMPT}</span> {b.cmd}
                </p>
              )}
              {b.body && <div className="mt-1">{b.body}</div>}
            </div>
          ))}

          {/* live prompt */}
          {booted && (
            <form onSubmit={submit} className="flex items-center gap-2">
              <label htmlFor="shell" className="shrink-0 text-signal-ink">
                {PROMPT}
              </label>
              <input
                id="shell"
                ref={inputRef}
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                aria-label="Terminal input"
                className="min-w-0 flex-1 bg-transparent text-fg caret-signal focus:outline-none"
              />
              {/* A form with no submit button cannot rely on implicit
                  submission; without this, Enter does nothing. */}
              <button type="submit" className="sr-only">
                run
              </button>
            </form>
          )}
        </div>

        {/* hints */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-hairline py-2.5">
          {["help", "whoami", "desks", "lore", "channel", "links"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setInput("");
                push(c, run(c));
              }}
              className="t-key text-faint transition-colors hover:text-signal-ink"
            >
              {c}
            </button>
          ))}
          <span className="t-key ml-auto hidden text-faint sm:inline">
            ↑ history · tab completes · ↓ scroll for more
          </span>
        </div>
      </div>
    </section>
  );
}

/* ---------------- helpers ---------------- */

const COMMANDS = [
  { name: "help", help: "list these commands" },
  { name: "whoami", help: "who is behind this" },
  { name: "desks", help: "the four desks" },
  { name: "lore", help: "posts, as text" },
  { name: "channel", help: "youtube status and pipeline" },
  { name: "links", help: "where else to find me" },
  { name: "subscribe", help: "get on the email list" },
  { name: "theme", help: "theme <dark|light>" },
  { name: "date", help: "current time" },
  { name: "clear", help: "wipe the screen" },
];

function Table({ cols, rows }: { cols: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left">
        <thead>
          <tr className="text-faint">
            {cols.map((c) => (
              <th key={c} className="pb-1 pr-6 font-normal">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="align-top">
              {r.map((cell, j) => (
                <td
                  key={j}
                  className={`py-0.5 pr-6 ${
                    j === 0 ? "whitespace-nowrap text-signal-ink" : "text-muted"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
