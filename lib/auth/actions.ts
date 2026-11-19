"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { logActivity } from "../activity";
import { hmac } from "./crypto";
import { getDummyHash, hashPassword, needsRehash, verifyPassword } from "./password";
import { isLoginThrottled, recordLoginAttempt } from "./rate-limit";
import { clientIp, createSession, invalidateCurrentSession } from "./session";

export type LoginState = { error?: string; email?: string } | undefined;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(256),
  next: z.string().max(500).optional(),
});

/** Only allow redirects back into the admin area (no open redirects). */
function safeNext(next: string | undefined): string {
  if (next && next.startsWith("/admin") && !next.startsWith("//") && !next.includes("\\")) return next;
  return "/admin";
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  const email = typeof formData.get("email") === "string" ? String(formData.get("email")).slice(0, 254) : "";
  if (!parsed.success) return { error: "Enter your email and password.", email };

  const ipHash = hmac(await clientIp());
  if (await isLoginThrottled(parsed.data.email, ipHash)) {
    return { error: "Too many attempts. Wait 15 minutes and try again.", email };
  }

  const user = await db().query.users.findFirst({ where: eq(schema.users.email, parsed.data.email) });
  // Always run a hash comparison so timing does not reveal whether the account exists.
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await getDummyHash()));

  if (!user || !valid) {
    await recordLoginAttempt(parsed.data.email, ipHash, false);
    return { error: "That email and password combination is not correct.", email };
  }

  await recordLoginAttempt(parsed.data.email, ipHash, true);
  const updates: Partial<typeof schema.users.$inferInsert> = { lastLoginAt: new Date() };
  if (needsRehash(user.passwordHash)) updates.passwordHash = await hashPassword(parsed.data.password);
  await db().update(schema.users).set(updates).where(eq(schema.users.id, user.id));

  await createSession(user.id);
  await logActivity({ userId: user.id, action: "auth.login", entityType: "user", entityId: user.id, summary: "Signed in" });
  redirect(safeNext(parsed.data.next));
}

export async function logoutAction(): Promise<void> {
  await invalidateCurrentSession();
  redirect("/admin/login");
}
