import "server-only";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db, schema, type Database } from "@/db";
import { isValidSlug, slugify } from "../slug";

/**
 * Categories and tags: read models with article counts, and the writes used
 * by the taxonomy admin screens. Callers (Server Actions) handle auth, cache
 * invalidation and the activity log.
 *
 * Taxonomy housekeeping (moving or merging) does not bump an article's
 * `updated_at` or `version`: it is not an editorial change, and bumping the
 * version would make any open editor tab report a conflict. Pending edits
 * (`working_copy`) are rewritten alongside the live columns so a later
 * "Update" does not resurrect a deleted category or tag.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export class TaxonomyError extends Error {
  constructor(
    message: string,
    readonly field?: "name" | "slug" | "target",
  ) {
    super(message);
    this.name = "TaxonomyError";
  }
}

/* ------------------------------------------------------------------ */
/*  Reads                                                              */
/* ------------------------------------------------------------------ */

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  position: number;
  articleCount: number;
  publishedCount: number;
};

export async function listCategoriesWithCounts(): Promise<CategoryRow[]> {
  return db()
    .select({
      id: schema.categories.id,
      name: schema.categories.name,
      slug: schema.categories.slug,
      description: schema.categories.description,
      position: schema.categories.position,
      articleCount: sql<number>`(select count(*)::int from articles a where a.category_id = "categories"."id")`,
      publishedCount: sql<number>`(select count(*)::int from articles a where a.category_id = "categories"."id" and a.status in ('published', 'scheduled') and a.published_at <= now())`,
    })
    .from(schema.categories)
    .orderBy(asc(schema.categories.position), asc(schema.categories.name));
}

export type TagRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  articleCount: number;
  createdAt: string;
};

export async function listTagsWithCounts(): Promise<TagRow[]> {
  const rows = await db()
    .select({
      id: schema.tags.id,
      name: schema.tags.name,
      slug: schema.tags.slug,
      description: schema.tags.description,
      createdAt: schema.tags.createdAt,
      articleCount: sql<number>`(select count(*)::int from article_tags t where t.tag_id = "tags"."id")`,
    })
    .from(schema.tags)
    .orderBy(sql`lower(${schema.tags.name})`);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function normaliseSlug(slugInput: string, name: string, max: number): string {
  const slug = slugify(slugInput.trim() || name, max);
  if (!slug || !isValidSlug(slug)) {
    throw new TaxonomyError("Use letters or numbers in the slug (for example “markets”).", "slug");
  }
  return slug;
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

type NavigationValue = { items?: { label: string; href: string }[] };

async function readNavigation(tx: Tx): Promise<NavigationValue | undefined> {
  const [row] = await tx.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, "navigation"));
  return row?.value as NavigationValue | undefined;
}

/** True when `href` is the category page `/category/<slug>` (optionally with a sub-path, query or fragment). */
function pointsAtCategory(href: string, slug: string): boolean {
  const base = `/category/${slug}`;
  return href === base || href.startsWith(`${base}/`) || href.startsWith(`${base}?`) || href.startsWith(`${base}#`);
}

/** Rewrites `/category/<old>` links in the navigation settings when a category slug changes. Returns links updated. */
async function rewriteNavigationLinks(tx: Tx, oldSlug: string, newSlug: string): Promise<number> {
  const value = await readNavigation(tx);
  if (!value?.items?.length) return 0;
  const from = `/category/${oldSlug}`;
  let changed = 0;
  const items = value.items.map((item) => {
    if (pointsAtCategory(item.href, oldSlug)) {
      changed++;
      return { ...item, href: `/category/${newSlug}${item.href.slice(from.length)}` };
    }
    return item;
  });
  if (changed) {
    await tx
      .update(schema.siteSettings)
      .set({ value: { ...value, items } })
      .where(eq(schema.siteSettings.key, "navigation"));
  }
  return changed;
}

/** Removes navigation links to `/category/<slug>` when that category is deleted (they would 404). Returns links removed. */
async function removeNavigationLinks(tx: Tx, slug: string): Promise<number> {
  const value = await readNavigation(tx);
  if (!value?.items?.length) return 0;
  const items = value.items.filter((item) => !pointsAtCategory(item.href, slug));
  const removed = value.items.length - items.length;
  if (removed) {
    await tx
      .update(schema.siteSettings)
      .set({ value: { ...value, items } })
      .where(eq(schema.siteSettings.key, "navigation"));
  }
  return removed;
}

/* ------------------------------------------------------------------ */
/*  Categories                                                         */
/* ------------------------------------------------------------------ */

export type CategoryInput = { name: string; slug: string; description: string };

export async function createCategory(input: CategoryInput) {
  const name = input.name.trim();
  const slug = normaliseSlug(input.slug, name, 80);
  try {
    return await db().transaction(async (tx) => {
      const [taken] = await tx
        .select({ name: schema.categories.name })
        .from(schema.categories)
        .where(eq(schema.categories.slug, slug))
        .limit(1);
      if (taken) throw new TaxonomyError(`“${taken.name}” already uses the slug “${slug}”. Choose another.`, "slug");
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${schema.categories.position}) + 1, 0)::int` })
        .from(schema.categories);
      const [row] = await tx
        .insert(schema.categories)
        .values({ name, slug, description: input.description.trim(), position: next })
        .returning();
      return row;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new TaxonomyError(`Another category already uses the slug “${slug}”.`, "slug");
    throw err;
  }
}

export async function updateCategory(id: string, input: CategoryInput) {
  const name = input.name.trim();
  const slug = normaliseSlug(input.slug, name, 80);
  try {
    return await db().transaction(async (tx) => {
      const [current] = await tx.select().from(schema.categories).where(eq(schema.categories.id, id)).for("update");
      if (!current) throw new TaxonomyError("That category no longer exists. Reload the page.");
      const [taken] = await tx
        .select({ name: schema.categories.name })
        .from(schema.categories)
        .where(and(eq(schema.categories.slug, slug), ne(schema.categories.id, id)))
        .limit(1);
      if (taken) throw new TaxonomyError(`“${taken.name}” already uses the slug “${slug}”. Choose another.`, "slug");
      const [row] = await tx
        .update(schema.categories)
        .set({ name, slug, description: input.description.trim() })
        .where(eq(schema.categories.id, id))
        .returning();
      const navLinksUpdated = current.slug !== slug ? await rewriteNavigationLinks(tx, current.slug, slug) : 0;
      return { category: row, previous: current, navLinksUpdated };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new TaxonomyError(`Another category already uses the slug “${slug}”.`, "slug");
    throw err;
  }
}

/** Persists a complete ordering. `ids` must contain every category exactly once. */
export async function reorderCategories(ids: string[]) {
  await db().transaction(async (tx) => {
    const existing = await tx.select({ id: schema.categories.id }).from(schema.categories).for("update");
    const known = new Set(existing.map((r) => r.id));
    if (new Set(ids).size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) {
      throw new TaxonomyError("The category list changed in the meantime. Reload the page and try again.");
    }
    for (const [position, id] of ids.entries()) {
      await tx.update(schema.categories).set({ position }).where(eq(schema.categories.id, id));
    }
  });
}

/**
 * Deletes a category. Its articles are either moved to `moveToId` or left
 * uncategorised; homepage sections that pointed at it follow the same choice.
 * Navigation links to its page are removed.
 */
export async function deleteCategory(id: string, moveToId: string | null) {
  return db().transaction(async (tx) => {
    const [category] = await tx.select().from(schema.categories).where(eq(schema.categories.id, id)).for("update");
    if (!category) throw new TaxonomyError("That category no longer exists. Reload the page.");

    let target: { id: string; name: string } | null = null;
    if (moveToId) {
      if (moveToId === id) throw new TaxonomyError("Choose a different category to move the articles to.", "target");
      const [t] = await tx
        .select({ id: schema.categories.id, name: schema.categories.name })
        .from(schema.categories)
        .where(eq(schema.categories.id, moveToId));
      if (!t) throw new TaxonomyError("The category you chose to move articles to no longer exists.", "target");
      target = t;
    }

    const moved = await tx
      .update(schema.articles)
      .set({ categoryId: target?.id ?? null, updatedAt: sql`${schema.articles.updatedAt}` })
      .where(eq(schema.articles.categoryId, id))
      .returning({ id: schema.articles.id });

    const replacement = target ? sql`to_jsonb(${target.id}::text)` : sql`'null'::jsonb`;
    await tx.execute(sql`
      update articles
      set working_copy = jsonb_set(working_copy, '{categoryId}', ${replacement})
      where working_copy is not null and working_copy->>'categoryId' = ${id}`);
    await tx.execute(sql`
      update homepage_sections
      set config = jsonb_set(config, '{categoryId}', ${replacement})
      where config->>'categoryId' = ${id}`);

    await tx.delete(schema.categories).where(eq(schema.categories.id, id));
    // Keep positions contiguous.
    await tx.execute(sql`
      update categories c set position = o.rn - 1
      from (select id, row_number() over (order by position, name) as rn from categories) o
      where c.id = o.id and c.position <> o.rn - 1`);
    // Header links to the deleted category would 404. (The caller invalidates the settings cache tag.)
    const navLinksRemoved = await removeNavigationLinks(tx, category.slug);

    return { category, target, moved: moved.length, navLinksRemoved };
  });
}

/* ------------------------------------------------------------------ */
/*  Tags                                                               */
/* ------------------------------------------------------------------ */

export type TagInput = { name: string; slug: string; description: string };

export async function createTag(input: TagInput) {
  const name = input.name.trim().replace(/\s+/g, " ");
  const slug = normaliseSlug(input.slug, name, 60);
  try {
    const [taken] = await db()
      .select({ name: schema.tags.name })
      .from(schema.tags)
      .where(eq(schema.tags.slug, slug))
      .limit(1);
    if (taken) throw new TaxonomyError(`The tag “${taken.name}” already uses the slug “${slug}”.`, "slug");
    const [row] = await db()
      .insert(schema.tags)
      .values({ name, slug, description: input.description.trim() })
      .returning();
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) throw new TaxonomyError(`Another tag already uses the slug “${slug}”.`, "slug");
    throw err;
  }
}

export async function updateTag(id: string, input: TagInput) {
  const name = input.name.trim().replace(/\s+/g, " ");
  const slug = normaliseSlug(input.slug, name, 60);
  try {
    return await db().transaction(async (tx) => {
      const [current] = await tx.select().from(schema.tags).where(eq(schema.tags.id, id)).for("update");
      if (!current) throw new TaxonomyError("That tag no longer exists. Reload the page.");
      const [taken] = await tx
        .select({ name: schema.tags.name })
        .from(schema.tags)
        .where(and(eq(schema.tags.slug, slug), ne(schema.tags.id, id)))
        .limit(1);
      if (taken) throw new TaxonomyError(`The tag “${taken.name}” already uses the slug “${slug}”.`, "slug");
      const [row] = await tx
        .update(schema.tags)
        .set({ name, slug, description: input.description.trim() })
        .where(eq(schema.tags.id, id))
        .returning();
      return { tag: row, previous: current };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new TaxonomyError(`Another tag already uses the slug “${slug}”.`, "slug");
    throw err;
  }
}

/** Removes `tagId` from (or replaces it in) pending edits' tag lists, de-duplicating. */
async function rewriteWorkingCopyTags(tx: Tx, tagId: string, replacement: string | null) {
  const element = replacement
    ? sql`case when e #>> '{}' = ${tagId} then ${replacement}::text else e #>> '{}' end`
    : sql`e #>> '{}'`;
  const filter = replacement ? sql`true` : sql`e #>> '{}' <> ${tagId}`;
  await tx.execute(sql`
    update articles
    set working_copy = jsonb_set(
      working_copy,
      '{tagIds}',
      coalesce(
        (select jsonb_agg(distinct v) from (
          select ${element} as v from jsonb_array_elements(working_copy->'tagIds') e where ${filter}
        ) s),
        '[]'::jsonb
      )
    )
    where working_copy is not null
      and jsonb_typeof(working_copy->'tagIds') = 'array'
      and working_copy->'tagIds' @> jsonb_build_array(${tagId}::text)`);
}

export async function deleteTag(id: string) {
  return db().transaction(async (tx) => {
    const [tag] = await tx.select().from(schema.tags).where(eq(schema.tags.id, id)).for("update");
    if (!tag) throw new TaxonomyError("That tag no longer exists. Reload the page.");
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.articleTags)
      .where(eq(schema.articleTags.tagId, id));
    await rewriteWorkingCopyTags(tx, id, null);
    await tx.delete(schema.tags).where(eq(schema.tags.id, id)); // article_tags rows cascade
    return { tag, articles: n };
  });
}

/** Moves every article from `fromId` to `intoId` (skipping articles that already have both), then deletes `fromId`. */
export async function mergeTags(fromId: string, intoId: string) {
  if (fromId === intoId) throw new TaxonomyError("Choose a different tag to merge into.", "target");
  return db().transaction(async (tx) => {
    const [from] = await tx.select().from(schema.tags).where(eq(schema.tags.id, fromId)).for("update");
    if (!from) throw new TaxonomyError("That tag no longer exists. Reload the page.");
    const [into] = await tx.select().from(schema.tags).where(eq(schema.tags.id, intoId)).for("update");
    if (!into) throw new TaxonomyError("The tag you chose to merge into no longer exists.", "target");

    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.articleTags)
      .where(eq(schema.articleTags.tagId, fromId));
    await tx.execute(sql`
      insert into article_tags (article_id, tag_id)
      select article_id, ${intoId}::uuid from article_tags where tag_id = ${fromId}::uuid
      on conflict do nothing`);
    await rewriteWorkingCopyTags(tx, fromId, intoId);
    await tx.delete(schema.tags).where(eq(schema.tags.id, fromId));
    return { from, into, articles: n };
  });
}
