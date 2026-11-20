/**
 * Integration tests for the article lifecycle against a real PostgreSQL
 * database. Set TEST_DATABASE_URL (the local `npm run db:start` cluster
 * creates `breezesk_test`; CI provides a Postgres service). Skipped when unset.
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

type Service = typeof import("@/lib/articles/service");
type Db = typeof import("@/db");

describe.skipIf(!TEST_URL)("article lifecycle (Postgres)", () => {
  let service: Service;
  let dbmod: Db;
  let userId: string;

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
    service = await import("@/lib/articles/service");
  });

  beforeEach(async () => {
    const { sql } = await import("drizzle-orm");
    await dbmod.db().execute(sql`TRUNCATE articles, article_revisions, article_tags, article_slug_history, tags, categories, media, activity_log, users RESTART IDENTITY CASCADE`);
    const [user] = await dbmod
      .db()
      .insert(dbmod.schema.users)
      .values({ email: "test@example.com", name: "Tester", passwordHash: "scrypt$15$8$3$x$y" })
      .returning();
    userId = user.id;
  });

  afterAll(async () => {
    await globalThis.__breezeskPool?.end();
  });

  const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

  async function fresh(title = "A title") {
    const id = await service.createArticle(userId, { title });
    const a = await service.getEditorArticle(id);
    return a!;
  }

  it("creates drafts with unique slugs", async () => {
    const a = await fresh("Same title");
    const b = await fresh("Same title");
    expect(a.status).toBe("draft");
    expect(a.state.slug).toBe("same-title");
    expect(b.state.slug).toBe("same-title-2");
  });

  it("rejects saves based on an outdated version (no lost updates)", async () => {
    const a = await fresh();
    const first = await service.saveArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("newer") }, reason: "autosave", userId });
    expect(first.ok).toBe(true);
    const stale = await service.saveArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("older") }, reason: "autosave", userId });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.code).toBe("conflict");
      expect(JSON.stringify(stale.current?.state.content)).toContain("newer");
    }
  });

  it("sanitises content on save", async () => {
    const a = await fresh();
    const evil = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "click", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] },
        { type: "rawHtml", attrs: { html: "<script>alert(1)</script>" } },
      ],
    };
    const res = await service.saveArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: evil }, reason: "manual", userId });
    expect(res.ok).toBe(true);
    const saved = await service.getEditorArticle(a.id);
    expect(JSON.stringify(saved!.state.content)).not.toContain("javascript:");
    expect(JSON.stringify(saved!.state.content)).not.toContain("script");
  });

  it("keeps edits to a live article private until it is updated", async () => {
    const a = await fresh("Live piece");
    const pub = await service.publishArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("version one") }, userId });
    expect(pub.ok && pub.status).toBe("published");

    const live = await service.getEditorArticle(a.id);
    const save = await service.saveArticle({ id: a.id, baseVersion: live!.version, state: { ...live!.state, content: doc("draft two") }, reason: "autosave", userId });
    expect(save.ok).toBe(true);

    const { eq } = await import("drizzle-orm");
    const [row] = await dbmod.db().select().from(dbmod.schema.articles).where(eq(dbmod.schema.articles.id, a.id));
    expect(JSON.stringify(row.content)).toContain("version one");
    expect(row.workingCopy).not.toBeNull();

    const editor = await service.getEditorArticle(a.id);
    expect(editor!.hasPendingChanges).toBe(true);
    const update = await service.publishArticle({ id: a.id, baseVersion: editor!.version, userId });
    expect(update.ok).toBe(true);
    const [after] = await dbmod.db().select().from(dbmod.schema.articles).where(eq(dbmod.schema.articles.id, a.id));
    expect(JSON.stringify(after.content)).toContain("draft two");
    expect(after.workingCopy).toBeNull();
    expect(after.revisedAt).not.toBeNull();
  });

  it("schedules, hides until due, then promotes", async () => {
    const { and, eq } = await import("drizzle-orm");
    const a = await fresh("Future piece");
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const res = await service.publishArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("soon") }, publishAt: future, userId });
    expect(res.ok && res.status).toBe("scheduled");

    const visible = () =>
      dbmod.db().select().from(dbmod.schema.articles).where(and(eq(dbmod.schema.articles.id, a.id), service.publicArticleWhere()));
    expect(await visible()).toHaveLength(0);

    await dbmod.db().update(dbmod.schema.articles).set({ publishedAt: new Date(Date.now() - 1000) }).where(eq(dbmod.schema.articles.id, a.id));
    expect(await visible()).toHaveLength(1); // visible even before the cron runs
    const promoted = await service.promoteDueScheduled();
    expect(promoted.map((p) => p.id)).toContain(a.id);
  });

  it('"Publish now" on a scheduled article uses the server clock', async () => {
    const a = await fresh("Brought forward");
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const s = await service.publishArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("soon") }, publishAt: future, userId });
    expect(s.ok && s.status).toBe("scheduled");
    const cur = await service.getEditorArticle(a.id);
    const res = await service.publishArticle({ id: a.id, baseVersion: cur!.version, publishAt: "now", userId });
    expect(res.ok && res.status).toBe("published");
    expect(new Date(res.publishedAt!).getTime()).toBeLessThanOrEqual(Date.now());
  });

  /** A live article with saved-but-unpublished edits (slug "wanted", cover + OG image). */
  async function liveWithPendingEdits() {
    const [img] = await dbmod
      .db()
      .insert(dbmod.schema.media)
      .values({ storageKey: `media/test/${crypto.randomUUID()}.jpg`, filename: "a.jpg", mimeType: "image/jpeg", status: "ready" })
      .returning();
    const a = await fresh("Live piece");
    const pub = await service.publishArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("body") }, userId });
    expect(pub.ok).toBe(true);
    const live = await service.getEditorArticle(a.id);
    const save = await service.saveArticle({
      id: a.id,
      baseVersion: live!.version,
      state: { ...live!.state, slug: "wanted", coverImageId: img.id, ogImageId: img.id },
      reason: "manual",
      userId,
    });
    expect(save.ok && save.slug).toBe("wanted");
    return { id: a.id, imageId: img.id };
  }

  it("unpublishing folds in pending edits whose slug was taken in the meantime", async () => {
    const { eq } = await import("drizzle-orm");
    const { id: articleId } = await liveWithPendingEdits();
    const other = await fresh("Other");
    const taken = await service.saveArticle({ id: other.id, baseVersion: other.version, state: { ...other.state, slug: "wanted" }, reason: "manual", userId });
    expect(taken.ok && taken.slug).toBe("wanted");

    expect(await service.withdrawArticle({ id: articleId, to: "draft", userId })).not.toBeNull();
    const [row] = await dbmod.db().select().from(dbmod.schema.articles).where(eq(dbmod.schema.articles.id, articleId));
    expect(row.status).toBe("draft");
    expect(row.slug).toBe("wanted-2");
    expect(row.workingCopy).toBeNull();
  });

  it("archiving folds in pending edits whose images were deleted", async () => {
    const { eq } = await import("drizzle-orm");
    const { id: articleId, imageId } = await liveWithPendingEdits();
    await dbmod.db().delete(dbmod.schema.media).where(eq(dbmod.schema.media.id, imageId)); // "Delete anyway"

    expect(await service.withdrawArticle({ id: articleId, to: "archived", userId })).not.toBeNull();
    const [row] = await dbmod.db().select().from(dbmod.schema.articles).where(eq(dbmod.schema.articles.id, articleId));
    expect(row.status).toBe("archived");
    expect(row.slug).toBe("wanted");
    expect(row.coverImageId).toBeNull();
    expect(row.ogImageId).toBeNull();
    expect(row.workingCopy).toBeNull();
  });

  it("refuses to publish an empty or untitled article", async () => {
    const a = await fresh("");
    const res = await service.publishArticle({ id: a.id, baseVersion: a.version, userId });
    expect(res.ok).toBe(false);
  });

  it("records the old slug when a live article is renamed", async () => {
    const a = await fresh("Original name");
    const p1 = await service.publishArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("body") }, userId });
    expect(p1.ok).toBe(true);
    const cur = await service.getEditorArticle(a.id);
    const p2 = await service.publishArticle({ id: a.id, baseVersion: cur!.version, state: { ...cur!.state, slug: "new-name" }, userId });
    expect(p2.ok && p2.slug).toBe("new-name");
    const { eq } = await import("drizzle-orm");
    const hist = await dbmod.db().select().from(dbmod.schema.articleSlugHistory).where(eq(dbmod.schema.articleSlugHistory.articleId, a.id));
    expect(hist.map((h) => h.slug)).toEqual(["original-name"]);
  });

  it("keeps revisions and restores them", async () => {
    const a = await fresh("Rev");
    const s1 = await service.saveArticle({ id: a.id, baseVersion: a.version, state: { ...a.state, content: doc("first") }, reason: "manual", userId });
    expect(s1.ok).toBe(true);
    const s2 = await service.saveArticle({ id: a.id, baseVersion: s1.ok ? s1.version : 0, state: { ...a.state, content: doc("second") }, reason: "manual", userId });
    expect(s2.ok).toBe(true);
    const revs = await service.listRevisions(a.id);
    expect(revs.length).toBe(2);
    const firstRev = revs[revs.length - 1];
    const restored = await service.restoreRevision({ id: a.id, revisionId: firstRev.id, baseVersion: s2.ok ? s2.version : 0, userId });
    expect(restored.ok).toBe(true);
    const now = await service.getEditorArticle(a.id);
    expect(JSON.stringify(now!.state.content)).toContain("first");
  });

  it("duplicates and deletes", async () => {
    const a = await fresh("Original");
    const copyId = await service.duplicateArticle(a.id, userId);
    const copy = await service.getEditorArticle(copyId!);
    expect(copy!.state.title).toBe("Copy of Original");
    expect(copy!.status).toBe("draft");
    expect(await service.deleteArticle(a.id, userId)).not.toBeNull();
    expect(await service.getEditorArticle(a.id)).toBeNull();
  });
});
