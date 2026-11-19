import Link from "next/link";

export default function ArticleNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="label text-muted">404</p>
      <h1 className="headline mt-3 text-4xl">This article doesn’t exist</h1>
      <p className="mt-3 max-w-md text-sm text-muted">It may have been deleted, or the link is wrong.</p>
      <Link
        href="/admin/articles"
        className="mt-8 inline-flex h-10 items-center border border-ink bg-ink px-4 font-sans text-sm font-medium text-paper transition-colors hover:bg-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Back to articles
      </Link>
    </main>
  );
}
