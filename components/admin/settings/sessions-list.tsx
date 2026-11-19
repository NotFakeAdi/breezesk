"use client";

import { useState, useTransition } from "react";
import { revokeOtherSessionsAction, revokeSessionAction } from "@/app/admin/(cms)/security/actions";
import type { SessionView } from "@/app/admin/(cms)/security/data";
import { useToast } from "@/components/admin/toast";
import { Badge, Button, ConfirmDialog } from "@/components/admin/ui";
import { LocalTime } from "./local-time";

/** Active sessions for the signed-in admin, with per-device and bulk sign-out. */
export function SessionsList({ initialSessions }: { initialSessions: SessionView[] }) {
  const toast = useToast();
  const [sessions, setSessions] = useState(initialSessions);
  const [revoking, setRevoking] = useState<SessionView | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [pending, startTransition] = useTransition();

  const others = sessions.filter((s) => !s.current);

  function revoke(session: SessionView) {
    startTransition(async () => {
      const res = await revokeSessionAction(session.ref);
      setRevoking(null);
      if (!res.ok) {
        toast.show(res.error, "error");
        // "Already ended" means it is gone either way.
        if (res.error.includes("already ended")) setSessions((list) => list.filter((s) => s.ref !== session.ref));
        return;
      }
      setSessions((list) => list.filter((s) => s.ref !== session.ref));
      toast.show(`Signed out ${session.device}`, "success");
    });
  }

  function revokeAll() {
    startTransition(async () => {
      const res = await revokeOtherSessionsAction();
      setRevokingAll(false);
      if (!res.ok) return toast.show(res.error, "error");
      setSessions((list) => list.filter((s) => s.current));
      toast.show(
        res.data.count ? `Signed out ${res.data.count} other session${res.data.count === 1 ? "" : "s"}` : "No other sessions were active",
        "success",
      );
    });
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-rule-soft border-y border-rule-soft">
        {sessions.map((session) => (
          <li key={session.ref} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                {session.device}
                {session.current ? <Badge tone="published">This device</Badge> : null}
              </p>
              <p className="meta mt-1 normal-case">
                Signed in <LocalTime iso={session.createdAt} /> · Last active <LocalTime iso={session.lastSeenAt} />
              </p>
            </div>
            {session.current ? (
              <span className="text-[0.8125rem] text-muted">Use Sign out to end this session.</span>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="self-start text-danger sm:self-auto"
                onClick={() => setRevoking(session)}
                disabled={pending}
                aria-label={`Sign out ${session.device}, last active ${new Date(session.lastSeenAt).toUTCString()}`}
              >
                Sign out
              </Button>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => setRevokingAll(true)} disabled={pending || !others.length}>
          Sign out all other sessions
        </Button>
        <span className="text-[0.8125rem] text-muted">
          {others.length
            ? `${others.length} other active session${others.length === 1 ? "" : "s"}.`
            : "No other devices are signed in."}
        </span>
      </div>

      <ConfirmDialog
        open={!!revoking}
        onClose={() => setRevoking(null)}
        onConfirm={() => revoking && revoke(revoking)}
        loading={pending}
        title="Sign out this session?"
        confirmLabel="Sign out session"
        description={revoking ? `${revoking.device} will need to sign in again to use the admin.` : null}
      />
      <ConfirmDialog
        open={revokingAll}
        onClose={() => setRevokingAll(false)}
        onConfirm={revokeAll}
        loading={pending}
        title="Sign out all other sessions?"
        confirmLabel="Sign out others"
        description={`Every other device (${others.length}) will be signed out immediately. This device stays signed in.`}
      />
    </div>
  );
}
