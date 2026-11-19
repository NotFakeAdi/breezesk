"use server";

import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/auth/dal";
import { invalidateOtherSessions, invalidateSessionById, listSessions } from "@/lib/auth/session";
import { describeUserAgent, sessionRef } from "./data";

/**
 * Session management for the signed-in admin. A session is only ever looked
 * up among the caller's own sessions (by its opaque reference), so one
 * account can never sign out another account's devices.
 */

export type SecurityActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof Error && err.name === "UnauthorizedError")
    return { ok: false, error: "Your session has expired. Sign in again, then retry." };
  if (err instanceof z.ZodError) return { ok: false, error: "That session reference is not valid." };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function revokeSessionAction(ref: string): Promise<SecurityActionResult<null>> {
  try {
    const { user, sessionId } = await requireAdmin();
    const wanted = z.string().regex(/^[A-Za-z0-9_-]{32}$/).parse(ref);
    const sessions = await listSessions(user.id);
    const target = sessions.find((s) => sessionRef(s.id) === wanted);
    if (!target) return { ok: false, error: "That session has already ended." };
    if (target.id === sessionId) return { ok: false, error: "This is the session you are using now. Use Sign out instead." };
    await invalidateSessionById(user.id, target.id);
    await logActivity({
      userId: user.id,
      action: "auth.session_revoked",
      entityType: "session",
      summary: `Signed out a session (${describeUserAgent(target.userAgent)})`,
    });
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function revokeOtherSessionsAction(): Promise<SecurityActionResult<{ count: number }>> {
  try {
    const { user, sessionId } = await requireAdmin();
    const count = await invalidateOtherSessions(user.id, sessionId);
    if (count) {
      await logActivity({
        userId: user.id,
        action: "auth.session_revoked",
        entityType: "session",
        summary: `Signed out ${count} other session${count === 1 ? "" : "s"}`,
      });
    }
    return { ok: true, data: { count } };
  } catch (err) {
    return failure(err);
  }
}
