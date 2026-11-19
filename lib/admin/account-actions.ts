"use server";

import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { logActivity } from "../activity";
import { requireAdmin } from "../auth/dal";
import { hashPassword, PASSWORD_MAX_LENGTH, validatePasswordStrength, verifyPassword } from "../auth/password";
import { beginPasswordAttempt, releaseAttempt } from "../auth/rate-limit";
import { clientNetworkHash, createSession, invalidateOtherSessions, invalidateSessionById, type SessionUser } from "../auth/session";

/**
 * Account Server Actions: profile (name, email) and password. Anything that
 * needs the current password is throttled exactly like sign-in (5 failures
 * per email / 20 per IP in 15 minutes) and wrong attempts are recorded in
 * `login_attempts`, so a hijacked session cannot brute-force the password.
 */

export type AccountActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof Error && err.name === "UnauthorizedError")
    return { ok: false, error: "Your session has expired. Sign in again, then retry." };
  if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Check the form and try again." };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

function isUniqueViolation(err: unknown): boolean {
  const code = (e: unknown) => (e && typeof e === "object" && "code" in e ? (e as { code: unknown }).code : undefined);
  return code(err) === "23505" || (err instanceof Error && code(err.cause) === "23505");
}

/** Verifies the signed-in user's current password with sign-in throttling. */
async function checkCurrentPassword(user: SessionUser, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  // Signed-in users are on a trusted device; per-network limits still apply,
  // so a hijacked session cannot brute-force the current password.
  const gate = await beginPasswordAttempt({ identifier: user.email, ipHash: await clientNetworkHash(), trustedDevice: true });
  if (!gate.allowed) {
    return { ok: false, error: "Too many incorrect password attempts. Wait 15 minutes and try again." };
  }
  const row = await db().query.users.findFirst({
    where: eq(schema.users.id, user.id),
    columns: { passwordHash: true },
  });
  const valid = row ? await verifyPassword(password, row.passwordHash) : false;
  if (!valid) return { ok: false, error: "Your current password is not correct." };
  await releaseAttempt(gate.attemptId);
  return { ok: true };
}

const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80, "Keep your name to 80 characters or fewer."),
  email: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() : v),
    z.email("Enter a valid email address.").max(254, "That email address is too long."),
  ),
  currentPassword: z.string().max(PASSWORD_MAX_LENGTH).optional(),
});

export async function updateProfileAction(input: {
  name: string;
  email: string;
  currentPassword?: string;
}): Promise<AccountActionResult<{ name: string; email: string }>> {
  try {
    const { user, sessionId } = await requireAdmin();
    const data = profileSchema.parse(input);
    const emailChanged = data.email !== user.email;

    if (emailChanged) {
      if (!data.currentPassword) return { ok: false, error: "Enter your current password to change your email address." };
      const check = await checkCurrentPassword(user, data.currentPassword);
      if (!check.ok) return check;
      const [taken] = await db()
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(and(eq(schema.users.email, data.email), ne(schema.users.id, user.id)))
        .limit(1);
      if (taken) return { ok: false, error: "That email address is already used by another account." };
    }

    try {
      await db().update(schema.users).set({ name: data.name, email: data.email }).where(eq(schema.users.id, user.id));
    } catch (err) {
      if (isUniqueViolation(err)) return { ok: false, error: "That email address is already used by another account." };
      throw err;
    }

    // A new sign-in email is a credential change: sign out every other device.
    if (emailChanged) await invalidateOtherSessions(user.id, sessionId);

    const parts = [
      data.name !== user.name ? "name" : null,
      emailChanged ? "sign-in email" : null,
    ].filter(Boolean);
    if (parts.length) {
      await logActivity({
        userId: user.id,
        action: "settings.changed",
        entityType: "user",
        entityId: user.id,
        summary: `Updated account ${parts.join(" and ")}`,
      });
    }
    return { ok: true, data: { name: data.name, email: data.email } };
  } catch (err) {
    return failure(err);
  }
}

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(PASSWORD_MAX_LENGTH),
  newPassword: z.string().min(1, "Enter a new password.").max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`),
  confirmPassword: z.string().max(PASSWORD_MAX_LENGTH),
});

/**
 * Changes the password, then signs out every other session for this account.
 * The session making the change stays signed in.
 */
export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<AccountActionResult<{ signedOut: number }>> {
  try {
    const { user, sessionId } = await requireAdmin();
    const data = passwordSchema.parse(input);
    if (data.newPassword !== data.confirmPassword) return { ok: false, error: "The new passwords do not match." };
    const weak = validatePasswordStrength(data.newPassword, user.email);
    if (weak) return { ok: false, error: weak };
    if (data.newPassword === data.currentPassword)
      return { ok: false, error: "Choose a new password that is different from your current one." };

    const check = await checkCurrentPassword(user, data.currentPassword);
    if (!check.ok) return check;

    const passwordHash = await hashPassword(data.newPassword);
    await db()
      .update(schema.users)
      .set({ passwordHash, passwordChangedAt: new Date() })
      .where(eq(schema.users.id, user.id));
    const signedOut = await invalidateOtherSessions(user.id, sessionId);
    // Rotate this device's session token too, so an old copy of the cookie stops working.
    await invalidateSessionById(user.id, sessionId);
    await createSession(user.id);

    await logActivity({
      userId: user.id,
      action: "auth.password_changed",
      entityType: "user",
      entityId: user.id,
      summary: signedOut
        ? `Changed password and signed out ${signedOut} other session${signedOut === 1 ? "" : "s"}`
        : "Changed password",
    });
    return { ok: true, data: { signedOut } };
  } catch (err) {
    return failure(err);
  }
}
