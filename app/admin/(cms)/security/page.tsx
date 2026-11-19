import type { Metadata } from "next";
import { LocalTime } from "@/components/admin/settings/local-time";
import { SessionsList } from "@/components/admin/settings/sessions-list";
import { Badge, PageHeader, Panel } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadSecurityOverview } from "./data";

export const metadata: Metadata = { title: "Security" };

const MEASURES: { title: string; body: string }[] = [
  {
    title: "Passwords are hashed with scrypt",
    body: "A memory-hard algorithm (N = 2¹⁵, r = 8, p = 3) with a random salt per password. The password itself is never stored or logged.",
  },
  {
    title: "Session tokens are stored only as hashes",
    body: "Your browser holds a random 256-bit token in an HTTP-only, SameSite cookie (Secure, with the __Host- prefix, in production). The database keeps only its SHA-256 hash, so a copy of the database cannot be used to sign in.",
  },
  {
    title: "30-day sliding sessions",
    body: "A session lasts 30 days and is extended while you use the admin. Sign out any device here; changing your password signs out every other device.",
  },
  {
    title: "Sign-in throttling",
    body: "Within 15 minutes, 5 failed attempts for one email from one network, or 20 from one network, block further attempts for that window (IPv6 networks are grouped by /64). Devices you have signed in on before stay exempt from the per-email limit, so someone else's failed attempts cannot lock you out. Wrong current-password entries on the Account page count too. Network addresses are kept only as keyed hashes.",
  },
  {
    title: "No public registration",
    body: "There is no sign-up page. Admin accounts can only be created on the server with the command line: npm run admin:create.",
  },
  {
    title: "Every request is checked on the server",
    body: "Each admin page and action verifies your session against the database before doing anything; the redirect to the sign-in page is only a convenience.",
  },
];

export default async function SecurityPage() {
  const { user, sessionId } = await requireAdminPage();
  const { sessions, attempts } = await loadSecurityOverview(user, sessionId);
  const failures = attempts.filter((a) => !a.success).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Account"
        title="Security"
        description="Where you are signed in, recent sign-in attempts for your account, and how the admin is protected."
      />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <div className="space-y-8">
          <Panel
            title="Active sessions"
            description={`${sessions.length} device${sessions.length === 1 ? "" : "s"} signed in to your account.`}
          >
            <SessionsList initialSessions={sessions} />
          </Panel>

          <Panel
            title="Recent sign-in attempts"
            description="The last 20 for your email address. Failed attempts are cleared after each successful sign-in."
          >
            {attempts.length ? (
              <>
                {failures ? (
                  <p className="mb-4 text-sm text-ink">
                    <span className="font-medium">{failures} failed attempt{failures === 1 ? "" : "s"}</span>{" "}
                    <span className="text-muted">since the last successful sign-in.</span>
                  </p>
                ) : null}
                <ol className="divide-y divide-rule-soft border-y border-rule-soft">
                  {attempts.map((attempt) => (
                    <li key={attempt.id} className="flex items-center justify-between gap-4 py-2.5">
                      <span className="flex items-center gap-3 text-sm">
                        {attempt.success ? (
                          <Badge tone="success">Success</Badge>
                        ) : (
                          <Badge tone="warning">Failed</Badge>
                        )}
                        <span className="text-ink-2">
                          {attempt.success ? "Signed in" : "Wrong password or blocked attempt"}
                        </span>
                      </span>
                      <LocalTime iso={attempt.createdAt} className="meta normal-case tabular" />
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="text-sm text-muted">No sign-in attempts have been recorded for this account yet.</p>
            )}
          </Panel>
        </div>

        <Panel title="How your admin is protected">
          <ul className="space-y-5">
            {MEASURES.map((m) => (
              <li key={m.title}>
                <p className="text-sm font-medium text-ink">{m.title}</p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted">{m.body}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
