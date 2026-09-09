import Link from "next/link";

export const metadata = { title: "404" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-svh max-w-[1800px] flex-col justify-center px-4 md:px-6">
      <p className="prompt text-muted">cat {"{requested}"}</p>
      <p className="mt-3 text-short">&gt; no such file or directory</p>

      <h1 className="t-xl mt-10">
        404<span className="text-signal-ink">_</span>
      </h1>
      <p className="mt-3 max-w-[42ch] text-muted">
        Wrong turn. The page you wanted either moved or never existed.
      </p>

      <Link
        href="/"
        className="mt-9 inline-flex w-max items-center gap-3 border border-hairline px-4 py-2 text-[0.6875rem] uppercase tracking-[0.16em] text-fg transition-colors hover:border-signal hover:text-signal-ink"
      >
        cd ~
      </Link>
    </main>
  );
}
