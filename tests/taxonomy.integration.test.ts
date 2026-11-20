/**
 * Category housekeeping against a real PostgreSQL database: navigation links
 * follow a renamed category and disappear with a deleted one. Skipped unless
 * a test database is configured (see articles.integration.test.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

for (const file of [".env.local", ".env"]) {
  const full = path.resolve(process.cwd(), file);
  if (fs.existsSync(full)) process.loadEnvFile(full);
}
const TEST_URL =
  process.env.TEST_DATABASE_URL ||
  (process.env.DATABASE_URL?.includes("127.0.0.1:54329/breezesk") ? process.env.DATABASE_URL.replace(/\/breezesk$/, "/breezesk_test") : "");

describe.skipIf(!TEST_URL)("category navigation links (Postgres)", () => {
  let taxonomy: typeof import("@/lib/admin/taxonomy");
  let dbmod: typeof import("@/db");
  let savedNav: unknown;
  const created: string[] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_URL;
    process.env.AUTH_SECRET ||= "test-secret-test-secret-test-secret-123";
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: TEST_URL, max: 1 });
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    await pool.end();
    dbmod = await import("@/db");
    taxonomy = await import("@/lib/admin/taxonomy");
    savedNav = (await readNav()) ?? null;
  });

  afterEach(async () => {
    const { inArray } = await import("drizzle-orm");
    if (created.length) await dbmod.db().delete(dbmod.schema.categories).where(inArray(dbmod.schema.categories.id, created.splice(0)));
  });

  afterAll(async () => {
    const { eq } = await import("drizzle-orm");
    if (savedNav === null) await dbmod.db().delete(dbmod.schema.siteSettings).where(eq(dbmod.schema.siteSettings.key, "navigation"));
    else await writeNav(savedNav);
    await globalThis.__breezeskPool?.end();
  });

  async function readNav() {
    const { eq } = await import("drizzle-orm");
    const [row] = await dbmod.db().select().from(dbmod.schema.siteSettings).where(eq(dbmod.schema.siteSettings.key, "navigation"));
    return row?.value as { items: { label: string; href: string }[] } | undefined;
  }

  async function writeNav(value: unknown) {
    await dbmod
      .db()
      .insert(dbmod.schema.siteSettings)
      .values({ key: "navigation", value })
      .onConflictDoUpdate({ target: dbmod.schema.siteSettings.key, set: { value } });
  }

  async function category(name: string) {
    const slug = `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
    const [row] = await dbmod.db().insert(dbmod.schema.categories).values({ name, slug }).returning();
    created.push(row.id);
    return row;
  }

  it("removes navigation links to a deleted category, keeping the rest", async () => {
    const gone = await category("Gone");
    const kept = await category("Kept");
    await writeNav({
      items: [
        { label: "Gone", href: `/category/${gone.slug}` },
        { label: "Gone p2", href: `/category/${gone.slug}?page=2` },
        { label: "Prefix", href: `/category/${gone.slug}-more` },
        { label: "Kept", href: `/category/${kept.slug}` },
        { label: "About", href: "/about" },
      ],
    });

    const res = await taxonomy.deleteCategory(gone.id, kept.id);
    expect(res.navLinksRemoved).toBe(2);
    expect((await readNav())!.items.map((i) => i.label)).toEqual(["Prefix", "Kept", "About"]);
  });

  it("still rewrites navigation links when a category's slug changes", async () => {
    const cat = await category("Renamed");
    await writeNav({ items: [{ label: "Renamed", href: `/category/${cat.slug}` }] });
    const newSlug = `${cat.slug}-new`;
    const res = await taxonomy.updateCategory(cat.id, { name: "Renamed", slug: newSlug, description: "" });
    expect(res.navLinksUpdated).toBe(1);
    expect((await readNav())!.items[0].href).toBe(`/category/${newSlug}`);
  });
});
