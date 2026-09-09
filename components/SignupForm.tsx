"use client";

import { useState } from "react";

/**
 * Email capture, styled as a shell input.
 *
 * Point NEXT_PUBLIC_NEWSLETTER_ENDPOINT at ConvertKit / Beehiiv / Formspree
 * and it starts working with no code change. While unset it says so plainly —
 * it never fakes a successful signup.
 */
const ENDPOINT = process.env.NEXT_PUBLIC_NEWSLETTER_ENDPOINT ?? "";

type State = "idle" | "sending" | "done" | "error" | "unconfigured";

export default function SignupForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ENDPOINT) {
      setState("unconfigured");
      return;
    }
    setState("sending");
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email }),
      });
      setState(res.ok ? "done" : "error");
      if (res.ok) setEmail("");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="w-full max-w-lg">
      <form onSubmit={onSubmit} className="flex items-center gap-2 border border-hairline px-3 py-2.5 focus-within:border-signal">
        <span className="shrink-0 text-signal-ink">$</span>
        <label htmlFor="email" className="sr-only">
          Email address
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="min-w-0 flex-1 bg-transparent text-fg placeholder:text-faint focus:outline-none"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="shrink-0 text-[0.6875rem] uppercase tracking-[0.16em] text-muted transition-colors hover:text-signal-ink disabled:opacity-50"
        >
          {state === "sending" ? "sending" : "enter ↵"}
        </button>
      </form>

      <p aria-live="polite" className="mt-2.5 min-h-[1.25rem] text-faint">
        {state === "done" && "> subscribed. no spam, no signals group."}
        {state === "error" && "> failed. try again in a minute."}
        {state === "unconfigured" &&
          "> no provider connected — set NEXT_PUBLIC_NEWSLETTER_ENDPOINT"}
        {state === "idle" && "> occasional. worth opening. leave whenever."}
      </p>
    </div>
  );
}
