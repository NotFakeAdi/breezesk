/**
 * Login throttling against a real database: limits hold under concurrency
 * and a trusted device is not locked out by someone else's failures.
 */
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

for (const file of [".env.local", ".env"]) {
  const full = path.resolve(process.cwd(), file);
  if (fs.existsSync(full)) process.loadEnvFile(full);
}
const TEST_URL =
  process.env.TEST_DATABASE_URL ||
  (process.env.DATABASE_URL?.includes("127.0.0.1:54329/breezesk") ? process.env.DATABASE_URL.replace(/\/breezesk$/, "/breezesk_test") : "");

describe.skipIf(!TEST_URL)("login throttling (Postgres)", () => {
  let rl: typeof import("@/lib/auth/rate-limit");
  let dbmod: typeof import("@/db");

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_URL;
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: TEST_URL, max: 1 });
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    await pool.end();
    dbmod = await import("@/db");
    rl = await import("@/lib/auth/rate-limit");
  });

  beforeEach(async () => {
    const { sql } = await import("drizzle-orm");
    await dbmod.db().execute(sql`TRUNCATE login_attempts`);
  });

  afterAll(async () => {
    await globalThis.__breezeskPool?.end();
  });

  it("allows only the per-pair limit even when 20 attempts arrive at once", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => rl.beginPasswordAttempt({ identifier: "a@x.test", ipHash: "net-1", trustedDevice: false })),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(rl.LIMITS.perPair);
  });

  it("limits one network across many emails", async () => {
    const results = [];
    for (let i = 0; i < rl.LIMITS.perNetwork + 5; i++) {
      results.push(await rl.beginPasswordAttempt({ identifier: `user${i}@x.test`, ipHash: "net-2", trustedDevice: false }));
    }
    expect(results.filter((r) => r.allowed)).toHaveLength(rl.LIMITS.perNetwork);
  });

  it("does not let distributed failures lock out a trusted device", async () => {
    for (let i = 0; i < rl.LIMITS.perIdentifier; i++) {
      await rl.beginPasswordAttempt({ identifier: "owner@x.test", ipHash: `attacker-${i}`, trustedDevice: false });
    }
    const stranger = await rl.beginPasswordAttempt({ identifier: "owner@x.test", ipHash: "new-net", trustedDevice: false });
    const owner = await rl.beginPasswordAttempt({ identifier: "owner@x.test", ipHash: "home-net", trustedDevice: true });
    expect(stranger.allowed).toBe(false);
    expect(owner.allowed).toBe(true);
  });

  it("clears the failure streak after a successful sign-in", async () => {
    let last;
    for (let i = 0; i < rl.LIMITS.perPair - 1; i++) {
      last = await rl.beginPasswordAttempt({ identifier: "b@x.test", ipHash: "net-3", trustedDevice: false });
    }
    if (!last?.allowed) throw new Error("expected allowed");
    await rl.completeSignIn(last.attemptId, "b@x.test");
    const again = await Promise.all(
      Array.from({ length: rl.LIMITS.perPair }, () => rl.beginPasswordAttempt({ identifier: "b@x.test", ipHash: "net-3", trustedDevice: false })),
    );
    expect(again.every((r) => r.allowed)).toBe(true);
  });
});

describe.skipIf(!TEST_URL)("auth secret bootstrap (Postgres)", () => {
  it("creates one stable secret, even under concurrent starts, and prefers the environment", async () => {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { Pool } = await import("pg");
    const { sql } = await import("drizzle-orm");
    const schema = await import("@/db/schema");
    const { ensureAuthSecret } = await import("@/lib/auth/secret");
    const pool = new Pool({ connectionString: TEST_URL, max: 4 });
    const database = drizzle(pool, { schema });
    const saved = process.env.AUTH_SECRET;
    try {
      await database.execute(sql`DELETE FROM app_secrets`);
      delete process.env.AUTH_SECRET;
      const sources = await Promise.all([ensureAuthSecret(database), ensureAuthSecret(database), ensureAuthSecret(database)]);
      expect(sources).toEqual(["database", "database", "database"]);
      const first = (process.env as Record<string, string | undefined>).AUTH_SECRET;
      expect(first?.length).toBeGreaterThanOrEqual(32);

      delete process.env.AUTH_SECRET;
      await ensureAuthSecret(database); // a "restart" reads the same value back
      expect(process.env.AUTH_SECRET).toBe(first);
      const rows = await database.execute(sql`SELECT count(*)::int AS n FROM app_secrets`);
      expect(rows.rows[0]).toEqual({ n: 1 });

      process.env.AUTH_SECRET = "x".repeat(40);
      expect(await ensureAuthSecret(database)).toBe("env");
      expect(process.env.AUTH_SECRET).toBe("x".repeat(40));
    } finally {
      process.env.AUTH_SECRET = saved;
      await pool.end();
    }
  });
});
