import "server-only";
import { and, count, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * Database-backed login throttling. Works across serverless instances because
 * the state lives in Postgres, not in memory.
 *
 *  - 5 failed attempts for one email in 15 minutes locks that email for the window.
 *  - 20 failed attempts from one IP in 15 minutes locks that IP for the window.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IDENTIFIER = 5;
const MAX_PER_IP = 20;

export async function isLoginThrottled(identifier: string, ipHash: string): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);
  const [byIdentifier, byIp] = await Promise.all([
    db()
      .select({ n: count() })
      .from(schema.loginAttempts)
      .where(
        and(
          eq(schema.loginAttempts.identifier, identifier),
          eq(schema.loginAttempts.success, false),
          gt(schema.loginAttempts.createdAt, since),
        ),
      ),
    db()
      .select({ n: count() })
      .from(schema.loginAttempts)
      .where(
        and(
          eq(schema.loginAttempts.ipHash, ipHash),
          eq(schema.loginAttempts.success, false),
          gt(schema.loginAttempts.createdAt, since),
        ),
      ),
  ]);
  return (byIdentifier[0]?.n ?? 0) >= MAX_PER_IDENTIFIER || (byIp[0]?.n ?? 0) >= MAX_PER_IP;
}

export async function recordLoginAttempt(identifier: string, ipHash: string, success: boolean) {
  await db().insert(schema.loginAttempts).values({ identifier, ipHash, success });
  if (success) {
    // A successful login clears the failure streak for that identifier.
    await db()
      .delete(schema.loginAttempts)
      .where(and(eq(schema.loginAttempts.identifier, identifier), eq(schema.loginAttempts.success, false)));
  }
  // Opportunistic cleanup of old rows.
  if (Math.random() < 0.05) {
    await db()
      .delete(schema.loginAttempts)
      .where(lt(schema.loginAttempts.createdAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)));
  }
}
