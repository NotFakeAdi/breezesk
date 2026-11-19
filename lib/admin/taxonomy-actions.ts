"use server";

import { z } from "zod";
import { logActivity } from "../activity";
import { requireAdmin } from "../auth/dal";
import { invalidate, TAGS } from "../revalidate";
import * as taxonomy from "./taxonomy";

/**
 * Server Actions for /admin/categories and /admin/tags. Each action
 * authenticates itself, validates input with zod, invalidates every public
 * surface that renders taxonomy, and records the change in the activity log.
 */

export type TaxonomyResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: "name" | "slug" | "description" | "target" };

const id = z.uuid();

const categoryInput = z.object({
  name: z.string().trim().min(1, "Give the category a name.").max(60, "Keep the name under 60 characters."),
  slug: z.string().trim().max(80, "Keep the slug under 80 characters.").default(""),
  description: z.string().trim().max(400, "Keep the description under 400 characters.").default(""),
});

const tagInput = z.object({
  name: z.string().trim().min(1, "Give the tag a name.").max(50, "Keep the tag name under 50 characters."),
  slug: z.string().trim().max(60, "Keep the slug under 60 characters.").default(""),
  description: z.string().trim().max(300, "Keep the description under 300 characters.").default(""),
});

function failure(err: unknown): { ok: false; error: string; field?: "name" | "slug" | "description" | "target" } {
  if (err instanceof taxonomy.TaxonomyError) return { ok: false, error: err.message, field: err.field };
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    const key = issue?.path[0];
    const field = key === "name" || key === "slug" || key === "description" ? key : undefined;
    return { ok: false, error: issue?.message ?? "Invalid input.", field };
  }
  if (err instanceof Error && err.name === "UnauthorizedError")
    return { ok: false, error: "Your session has expired. Sign in again in another tab, then retry." };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

function invalidateCategories() {
  invalidate([TAGS.taxonomy, TAGS.articles, TAGS.settings, TAGS.homepage]);
}

function invalidateTags() {
  invalidate([TAGS.taxonomy, TAGS.articles]);
}

/* ------------------------------- Categories ------------------------------ */

export async function createCategoryAction(input: z.input<typeof categoryInput>): Promise<TaxonomyResult<{ id: string; slug: string }>> {
  try {
    const { user } = await requireAdmin();
    const data = categoryInput.parse(input);
    const row = await taxonomy.createCategory(data);
    invalidateCategories();
    await logActivity({
      userId: user.id,
      action: "category.changed",
      entityType: "category",
      entityId: row.id,
      summary: `Created category “${row.name}”`,
    });
    return { ok: true, data: { id: row.id, slug: row.slug } };
  } catch (err) {
    return failure(err);
  }
}

export async function updateCategoryAction(
  categoryId: string,
  input: z.input<typeof categoryInput>,
): Promise<TaxonomyResult<{ slug: string; navLinksUpdated: number }>> {
  try {
    const { user } = await requireAdmin();
    const data = categoryInput.parse(input);
    const { category, previous, navLinksUpdated } = await taxonomy.updateCategory(id.parse(categoryId), data);
    invalidateCategories();
    const renamed = previous.name !== category.name ? ` (was “${previous.name}”)` : "";
    const moved = previous.slug !== category.slug ? `; URL /category/${previous.slug} → /category/${category.slug}` : "";
    await logActivity({
      userId: user.id,
      action: "category.changed",
      entityType: "category",
      entityId: category.id,
      summary: `Edited category “${category.name}”${renamed}${moved}`,
    });
    return { ok: true, data: { slug: category.slug, navLinksUpdated } };
  } catch (err) {
    return failure(err);
  }
}

export async function reorderCategoriesAction(ids: string[]): Promise<TaxonomyResult> {
  try {
    const { user } = await requireAdmin();
    const parsed = z.array(id).min(1).max(500).parse(ids);
    await taxonomy.reorderCategories(parsed);
    invalidateCategories();
    await logActivity({
      userId: user.id,
      action: "category.changed",
      entityType: "category",
      entityId: null,
      summary: "Reordered categories",
    });
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteCategoryAction(
  categoryId: string,
  options: { moveTo: string | null },
): Promise<TaxonomyResult<{ moved: number }>> {
  try {
    const { user } = await requireAdmin();
    const parsedId = id.parse(categoryId);
    const moveTo = id.nullable().parse(options.moveTo ?? null);
    const { category, target, moved } = await taxonomy.deleteCategory(parsedId, moveTo);
    invalidateCategories();
    const what = moved === 1 ? "1 article" : `${moved} articles`;
    await logActivity({
      userId: user.id,
      action: "category.changed",
      entityType: "category",
      entityId: null,
      summary: moved
        ? target
          ? `Deleted category “${category.name}”, moved ${what} to “${target.name}”`
          : `Deleted category “${category.name}”, left ${what} uncategorised`
        : `Deleted category “${category.name}”`,
    });
    return { ok: true, data: { moved } };
  } catch (err) {
    return failure(err);
  }
}

/* --------------------------------- Tags ---------------------------------- */

export async function createTagAction(input: z.input<typeof tagInput>): Promise<TaxonomyResult<{ id: string }>> {
  try {
    const { user } = await requireAdmin();
    const row = await taxonomy.createTag(tagInput.parse(input));
    invalidateTags();
    await logActivity({ userId: user.id, action: "tag.changed", entityType: "tag", entityId: row.id, summary: `Created tag “${row.name}”` });
    return { ok: true, data: { id: row.id } };
  } catch (err) {
    return failure(err);
  }
}

export async function updateTagAction(tagId: string, input: z.input<typeof tagInput>): Promise<TaxonomyResult> {
  try {
    const { user } = await requireAdmin();
    const { tag, previous } = await taxonomy.updateTag(id.parse(tagId), tagInput.parse(input));
    invalidateTags();
    const renamed = previous.name !== tag.name ? ` (was “${previous.name}”)` : "";
    await logActivity({ userId: user.id, action: "tag.changed", entityType: "tag", entityId: tag.id, summary: `Edited tag “${tag.name}”${renamed}` });
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteTagAction(tagId: string): Promise<TaxonomyResult<{ articles: number }>> {
  try {
    const { user } = await requireAdmin();
    const { tag, articles } = await taxonomy.deleteTag(id.parse(tagId));
    invalidateTags();
    await logActivity({
      userId: user.id,
      action: "tag.changed",
      entityType: "tag",
      entityId: null,
      summary: `Deleted tag “${tag.name}”${articles ? ` (removed from ${articles === 1 ? "1 article" : `${articles} articles`})` : ""}`,
    });
    return { ok: true, data: { articles } };
  } catch (err) {
    return failure(err);
  }
}

export async function mergeTagsAction(fromId: string, intoId: string): Promise<TaxonomyResult<{ articles: number }>> {
  try {
    const { user } = await requireAdmin();
    const { from, into, articles } = await taxonomy.mergeTags(id.parse(fromId), id.parse(intoId));
    invalidateTags();
    await logActivity({
      userId: user.id,
      action: "tag.changed",
      entityType: "tag",
      entityId: into.id,
      summary: `Merged tag “${from.name}” into “${into.name}”`,
    });
    return { ok: true, data: { articles } };
  } catch (err) {
    return failure(err);
  }
}
