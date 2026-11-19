import Link from "next/link";
import { logoutAction } from "@/lib/auth/actions";
import { getCurrentSession } from "@/lib/auth/session";

/** Wordmark shown in the sidebar, the mobile top bar and the drawer. */
export function Brand() {
  return (
    <Link href="/admin" className="group flex items-baseline gap-2" aria-label="BreezeSK CMS, dashboard">
      <span className="font-sans text-[1.0625rem] font-extrabold uppercase leading-none tracking-[-0.02em]">BreezeSK</span>
      <span className="meta leading-none group-hover:text-ink">Control room</span>
    </Link>
  );
}

/** Signed-in user + sign out. Reads the session, so render it inside <Suspense>. */
export async function AccountBlock() {
  const session = await getCurrentSession();
  if (!session) return null;
  const { user } = session;
  return (
    <div className="space-y-3">
      <div className="min-w-0">
        <p className="meta">Signed in</p>
        <p className="mt-1 truncate text-sm font-medium text-ink">{user.name}</p>
        <p className="truncate font-mono text-[0.6875rem] text-muted">{user.email}</p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <a href="/" target="_blank" rel="noopener noreferrer" className="label text-ink-2 hover:text-ink">
          View site <span aria-hidden>↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <form action={logoutAction}>
          <button type="submit" className="label text-muted underline-offset-4 hover:text-ink hover:underline">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export function AccountBlockSkeleton() {
  return (
    <div className="space-y-2" aria-hidden>
      <div className="h-2.5 w-14 bg-paper-2" />
      <div className="h-3.5 w-32 bg-paper-2" />
      <div className="h-2.5 w-40 bg-paper-2" />
      <div className="h-3 w-full bg-paper-2" />
    </div>
  );
}
