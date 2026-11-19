import "server-only";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { describeIssue, FIELD_LABELS } from "@/components/admin/settings/issues";
import { db, schema, type Database } from "@/db";
import type { ArticleStatus } from "../articles/schema";
import { listTaxonomy } from "../articles/service";
import {
  DEFAULT_SECTIONS,
  parseSectionConfig,
  SECTION_SCHEMAS,
  type SectionType,
} from "../homepage/schema";

/**
 * Admin reads and writes for `homepage_sections`. The public homepage renders
 * enabled rows in `position` order; when the table is empty it falls back to
 * DEFAULT_SECTIONS (see lib/public/queries.ts). Structural changes take a
 * table lock so two tabs cannot interleave reorders, inserts and deletes.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Conn = Tx | Database;

/** A stored section. `type` is a plain string so rows of a retired type can still be listed and removed. */
export type AdminSection = {
  id: string;
  type: string;
  title: string;
  enabled: boolean;
  position: number;
  config: Record<string, unknown>;
};

export type ArticleRef = {
  id: string;
  title: string;
  slug: string;
  status: ArticleStatus;
  publishedAt: string | null;
  categoryName: string | null;
};

export type CategoryOption = { id: string; name: string; slug: string };

const sections = schema.homepageSections;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toSection(row: typeof sections.$inferSelect): AdminSection {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    enabled: row.enabled,
    position: row.position,
    config: row.config && typeof row.config === "object" ? row.config : {},
  };
}

/* ------------------------------------------------------------------ */
/*  Reads                                                              */
/* ------------------------------------------------------------------ */

export async function listSections(conn: Conn = db()): Promise<AdminSection[]> {
  const rows = await conn.select().from(sections).orderBy(asc(sections.position), asc(sections.createdAt));
  return rows.map(toSection);
}

export async function getSection(id: string): Promise<AdminSection | null> {
  const [row] = await db().select().from(sections).where(eq(sections.id, id)).limit(1);
  return row ? toSection(row) : null;
}

/** Article ids referenced by featured and collection sections (for titles in the list). */
export function referencedArticleIds(list: AdminSection[]): string[] {
  const ids = new Set<string>();
  for (const s of list) {
    if (s.type === "featured" && typeof s.config.articleId === "string") ids.add(s.config.articleId);
    if (s.type === "collection" && Array.isArray(s.config.articleIds)) {
      for (const id of s.config.articleIds) if (typeof id === "string") ids.add(id);
    }
  }
  return [...ids].filter((id) => UUID_RE.test(id));
}

export async function getArticleRefs(ids: string[]): Promise<ArticleRef[]> {
  const unique = [...new Set(ids)].filter((id) => UUID_RE.test(id));
  if (!unique.length) return [];
  const a = schema.articles;
  const rows = await db()
    .select({
      id: a.id,
      title: a.title,
      slug: a.slug,
      status: a.status,
      publishedAt: a.publishedAt,
      categoryName: schema.categories.name,
    })
    .from(a)
    .leftJoin(schema.categories, eq(schema.categories.id, a.categoryId))
    .where(inArray(a.id, unique));
  return rows.map((r) => ({ ...r, publishedAt: r.publishedAt?.toISOString() ?? null }));
}

/** Everything the homepage settings screen needs on first render. */
export async function loadHomepageEditor(): Promise<{
  sections: AdminSection[];
  categories: CategoryOption[];
  articles: ArticleRef[];
}> {
  const [list, taxonomy] = await Promise.all([listSections(), listTaxonomy()]);
  const articles = await getArticleRefs(referencedArticleIds(list));
  return { sections: list, categories: taxonomy.categories, articles };
}

/* ------------------------------------------------------------------ */
/*  Validation                                                         */
/* ------------------------------------------------------------------ */

export type ConfigResult = { ok: true; config: Record<string, unknown> } | { ok: false; error: string };

/**
 * Validates a section config against its schema and checks that referenced
 * categories and articles still exist. Collections are de-duplicated and lose
 * any articles that have since been deleted.
 */
export async function cleanSectionConfig(type: SectionType, input: unknown): Promise<ConfigResult> {
  const parsed = SECTION_SCHEMAS[type].safeParse(input ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = [...(issue?.path ?? [])].reverse().find((p): p is string => typeof p === "string");
    return { ok: false, error: issue ? describeIssue(issue, field ? FIELD_LABELS[field] : undefined) : "Invalid settings." };
  }
  const config = { ...(parsed.data as Record<string, unknown>) };

  if ((type === "grid" || type === "category") && typeof config.categoryId === "string") {
    const [cat] = await db()
      .select({ id: schema.categories.id })
      .from(schema.categories)
      .where(eq(schema.categories.id, config.categoryId))
      .limit(1);
    if (!cat) return { ok: false, error: "That category no longer exists. Choose another." };
  }

  if (type === "featured" && typeof config.articleId === "string") {
    const [article] = await db()
      .select({ id: schema.articles.id })
      .from(schema.articles)
      .where(eq(schema.articles.id, config.articleId))
      .limit(1);
    if (!article) return { ok: false, error: "That article no longer exists. Choose another." };
  }

  if (type === "collection") {
    const ids = [...new Set((config.articleIds as string[] | undefined) ?? [])];
    const found = ids.length
      ? await db().select({ id: schema.articles.id }).from(schema.articles).where(inArray(schema.articles.id, ids))
      : [];
    const existing = new Set(found.map((r) => r.id));
    config.articleIds = ids.filter((id) => existing.has(id));
  }

  return { ok: true, config };
}

/* ------------------------------------------------------------------ */
/*  Writes                                                             */
/* ------------------------------------------------------------------ */

async function lockSections(tx: Tx) {
  // Self-conflicting lock: concurrent structural edits run one after another.
  await tx.execute(sql`LOCK TABLE homepage_sections IN SHARE ROW EXCLUSIVE MODE`);
}

function defaultRows() {
  return DEFAULT_SECTIONS.map((s, i) => ({
    type: s.type,
    title: s.title,
    enabled: true,
    position: i,
    config: parseSectionConfig(s.type, s.config) as Record<string, unknown>,
  }));
}

/** Inserts the default layout if (and only if) there are no sections yet. */
export async function createDefaultLayout(): Promise<{ created: boolean; sections: AdminSection[] }> {
  return db().transaction(async (tx) => {
    await lockSections(tx);
    const existing = await listSections(tx);
    if (existing.length) return { created: false, sections: existing };
    await tx.insert(sections).values(defaultRows());
    return { created: true, sections: await listSections(tx) };
  });
}

/** Replaces every section with the default layout. */
export async function resetToDefaultLayout(): Promise<AdminSection[]> {
  return db().transaction(async (tx) => {
    await lockSections(tx);
    await tx.delete(sections);
    await tx.insert(sections).values(defaultRows());
    return listSections(tx);
  });
}

/** Appends a section at the end. `config` must already be validated. */
export async function addSection(input: {
  type: SectionType;
  title: string;
  config: Record<string, unknown>;
}): Promise<{ id: string; sections: AdminSection[] }> {
  return db().transaction(async (tx) => {
    await lockSections(tx);
    const [{ last }] = await tx
      .select({ last: sql<number>`coalesce(max(${sections.position}), -1)::int` })
      .from(sections);
    const [row] = await tx
      .insert(sections)
      .values({ type: input.type, title: input.title, enabled: true, position: last + 1, config: input.config })
      .returning({ id: sections.id });
    return { id: row.id, sections: await listSections(tx) };
  });
}

/** Updates title and config. `config` must already be validated. Returns null if the section is gone. */
export async function updateSection(
  id: string,
  data: { title: string; config: Record<string, unknown> },
): Promise<AdminSection[] | null> {
  const [row] = await db()
    .update(sections)
    .set({ title: data.title, config: data.config })
    .where(eq(sections.id, id))
    .returning({ id: sections.id });
  return row ? listSections() : null;
}

export async function setSectionEnabled(id: string, enabled: boolean): Promise<AdminSection[] | null> {
  const [row] = await db().update(sections).set({ enabled }).where(eq(sections.id, id)).returning({ id: sections.id });
  return row ? listSections() : null;
}

/**
 * Persists a complete order. `ids` must contain exactly the current sections;
 * otherwise (another tab added or removed one) nothing changes and null is returned.
 */
export async function reorderSections(ids: string[]): Promise<AdminSection[] | null> {
  return db().transaction(async (tx) => {
    await lockSections(tx);
    const existing = new Set((await tx.select({ id: sections.id }).from(sections)).map((r) => r.id));
    const incoming = new Set(ids);
    if (incoming.size !== ids.length || incoming.size !== existing.size || ids.some((id) => !existing.has(id))) {
      return null;
    }
    for (const [position, id] of ids.entries()) {
      await tx.update(sections).set({ position }).where(eq(sections.id, id));
    }
    return listSections(tx);
  });
}

/** Deletes a section and closes the gap in positions. Returns null if it was already gone. */
export async function deleteSection(
  id: string,
): Promise<{ deleted: { type: string; title: string }; sections: AdminSection[] } | null> {
  return db().transaction(async (tx) => {
    await lockSections(tx);
    const [deleted] = await tx
      .delete(sections)
      .where(eq(sections.id, id))
      .returning({ type: sections.type, title: sections.title });
    if (!deleted) return null;
    const rest = await listSections(tx);
    for (const [position, s] of rest.entries()) {
      if (s.position !== position) await tx.update(sections).set({ position }).where(eq(sections.id, s.id));
    }
    return { deleted, sections: await listSections(tx) };
  });
}
