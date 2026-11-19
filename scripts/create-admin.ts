/**
 * Secure bootstrap for the administrator account. There is deliberately no
 * public registration route — this script is the only way to create an admin.
 *
 *   npm run admin:create                         # interactive
 *   npm run admin:create -- --reset              # reset an existing admin's password
 *
 * Non-interactive (CI / one-off against production):
 *   ADMIN_EMAIL=you@example.com ADMIN_NAME="Your Name" ADMIN_PASSWORD=... npm run admin:create
 *
 * Point DATABASE_URL at production to bootstrap a deployed site.
 */
import { requireEnv } from "./_env";
import { drizzle } from "drizzle-orm/node-postgres";
import { count, eq } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "../db/schema";
import { hashPassword, validatePasswordStrength } from "../lib/auth/password";
import { prompt } from "./_prompt";

const args = new Set(process.argv.slice(2));
const reset = args.has("--reset");
const MAX_TRIES = 3;

async function askEmail(): Promise<string> {
  for (let i = 0; i < MAX_TRIES; i++) {
    const email = (await prompt("Admin email: ")).toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email;
    console.log("  That does not look like an email address. Try again.");
  }
  throw new Error("No valid email address entered.");
}

/** Asks for a new password twice (shown as *), re-asking on mismatch or weakness. */
async function askNewPassword(email: string): Promise<string> {
  console.log("  Use 12+ characters mixing letters, numbers and symbols — or 16+ characters of any kind.");
  for (let i = 0; i < MAX_TRIES; i++) {
    const password = await prompt("Password: ", { hidden: true });
    const weakness = validatePasswordStrength(password, email);
    if (weakness) {
      console.log(`  ${weakness} Try again.`);
      continue;
    }
    const confirm = await prompt("Confirm password: ", { hidden: true });
    if (password === confirm) return password;
    console.log("  The two passwords did not match. Try again.");
  }
  throw new Error("Password not set — too many attempts. Run the command again.");
}

async function main() {
  const pool = new Pool({ connectionString: requireEnv("DATABASE_URL"), max: 1 });
  const db = drizzle(pool, { schema });

  try {
    const [{ n }] = await db.select({ n: count() }).from(schema.users);

    if (n > 0 && !reset) {
      console.error(
        "\n  An administrator already exists. Use `npm run admin:create -- --reset` to reset a password.\n",
      );
      process.exitCode = 1;
      return;
    }

    const email = process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim().toLowerCase() : await askEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That does not look like an email address.");

    const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
    if (reset && !existing) throw new Error(`No admin with email ${email}.`);

    const name = existing?.name ?? (process.env.ADMIN_NAME || (await prompt("Display name: ")) || "BreezeSK");

    const password = process.env.ADMIN_PASSWORD ?? (await askNewPassword(email));
    const weakness = validatePasswordStrength(password, email);
    if (weakness) throw new Error(weakness);

    const passwordHash = await hashPassword(password);

    if (existing) {
      await db
        .update(schema.users)
        .set({ passwordHash, passwordChangedAt: new Date() })
        .where(eq(schema.users.id, existing.id));
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id));
      await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.identifier, email));
      console.log(`\n  Password reset for ${email}. All existing sessions were signed out.\n`);
    } else {
      await db.insert(schema.users).values({ email, name, passwordHash, role: "owner" });
      console.log(`\n  Administrator ${email} created. Sign in at /admin/login.\n`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(`\n  ${err instanceof Error ? err.message : err}\n`);
  process.exit(1);
});
