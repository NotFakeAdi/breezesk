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
import readline from "node:readline";
import { Writable } from "node:stream";
import { drizzle } from "drizzle-orm/node-postgres";
import { count, eq } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "../db/schema";
import { hashPassword, validatePasswordStrength } from "../lib/auth/password";

const args = new Set(process.argv.slice(2));
const reset = args.has("--reset");

function ask(question: string, hidden = false): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
    muted = hidden;
  });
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

    const email = (process.env.ADMIN_EMAIL || (await ask("Admin email: "))).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That does not look like an email address.");

    const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
    if (reset && !existing) throw new Error(`No admin with email ${email}.`);

    const name = existing?.name ?? (process.env.ADMIN_NAME || (await ask("Display name: ")) || "BreezeSK");

    let password = process.env.ADMIN_PASSWORD ?? "";
    if (!password) {
      password = await ask("Password (hidden): ", true);
      const confirm = await ask("Confirm password: ", true);
      if (password !== confirm) throw new Error("Passwords do not match.");
    }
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
