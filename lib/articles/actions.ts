"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "../auth/dal";
import { invalidate, invalidateArticle, TAGS } from "../revalidate";
import type { EditorArticle, RevisionSummary, SaveResult } from "./schema";
import * as service from "./service";

/**
 * Server Actions for the article lifecycle. Every action authenticates the
 * admin itself (never trust the caller), validates input with zod, and
 * invalidates the public cache only when public content actually changed.
 */

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

const id = z.uuid();

function failure(err: unknown): { ok: false; error: string; code?: "unauthorised" } {
  if (err instanceof Error && err.name === "UnauthorizedError")
    return { ok: false, code: "unauthorised", error: "Your session has expired. Sign in again in another tab, then retry." };
  if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Invalid input." };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Form action: creates a draft and opens it in the editor. */
export async function createArticleAction(): Promise<void> {
  const { user } = await requireAdmin();
  const newId = await service.createArticle(user.id);
  redirect(`/admin/articles/${newId}/edit`);
}

export async function getEditorArticleAction(articleId: string): Promise<ActionResult<EditorArticle>> {
  try {
    await requireAdmin();
    const article = await service.getEditorArticle(id.parse(articleId));
    return article ? { ok: true, data: article } : { ok: false, error: "Article not found." };
  } catch (err) {
    return failure(err);
  }
}

/** Autosave / manual save. Never touches public pages (drafts are private; live articles save to a working copy). */
export async function saveArticleAction(input: {
  id: string;
  baseVersion: number;
  state: unknown;
  reason: "autosave" | "manual";
}): Promise<SaveResult> {
  try {
    const { user } = await requireAdmin();
    const parsed = z
      .object({ id, baseVersion: z.number().int().min(1), reason: z.enum(["autosave", "manual"]) })
      .parse(input);
    return await service.saveArticle({ ...parsed, state: input.state, userId: user.id });
  } catch (err) {
    return failure(err);
  }
}

export async function publishArticleAction(input: {
  id: string;
  baseVersion: number;
  state?: unknown;
  publishAt?: string | null;
}): Promise<service.PublishOutcome> {
  try {
    const { user } = await requireAdmin();
    const parsed = z
      .object({
        id,
        baseVersion: z.number().int().min(1),
        // "now" = the server's clock (a browser clock running fast would otherwise schedule the post).
        publishAt: z.union([z.literal("now"), z.iso.datetime({ offset: true })]).nullish(),
      })
      .parse(input);
    const result = await service.publishArticle({ ...parsed, state: input.state, userId: user.id });
    if (result.ok) {
      invalidateArticle(parsed.id);
      invalidate([TAGS.taxonomy]);
    }
    return result;
  } catch (err) {
    return failure(err);
  }
}

export async function unpublishArticleAction(articleId: string): Promise<ActionResult> {
  try {
    const { user } = await requireAdmin();
    const res = await service.withdrawArticle({ id: id.parse(articleId), to: "draft", userId: user.id });
    if (!res) return { ok: false, error: "Article not found." };
    invalidateArticle(articleId);
    invalidate([TAGS.taxonomy]);
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function archiveArticleAction(articleId: string): Promise<ActionResult> {
  try {
    const { user } = await requireAdmin();
    const res = await service.withdrawArticle({ id: id.parse(articleId), to: "archived", userId: user.id });
    if (!res) return { ok: false, error: "Article not found." };
    invalidateArticle(articleId);
    invalidate([TAGS.taxonomy]);
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function restoreArchivedAction(articleId: string): Promise<ActionResult> {
  try {
    const { user } = await requireAdmin();
    const ok = await service.restoreArchived(id.parse(articleId), user.id);
    return ok ? { ok: true, data: null } : { ok: false, error: "Only archived articles can be restored." };
  } catch (err) {
    return failure(err);
  }
}

export async function discardChangesAction(articleId: string): Promise<ActionResult<EditorArticle>> {
  try {
    await requireAdmin();
    await service.discardPendingChanges(id.parse(articleId));
    const article = await service.getEditorArticle(articleId);
    return article ? { ok: true, data: article } : { ok: false, error: "Article not found." };
  } catch (err) {
    return failure(err);
  }
}

export async function duplicateArticleAction(articleId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const { user } = await requireAdmin();
    const newId = await service.duplicateArticle(id.parse(articleId), user.id);
    return newId ? { ok: true, data: { id: newId } } : { ok: false, error: "Article not found." };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteArticleAction(articleId: string): Promise<ActionResult> {
  try {
    const { user } = await requireAdmin();
    const row = await service.deleteArticle(id.parse(articleId), user.id);
    if (!row) return { ok: false, error: "Article not found." };
    invalidateArticle(articleId);
    invalidate([TAGS.taxonomy]);
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function setFeaturedAction(articleId: string, featured: boolean): Promise<ActionResult> {
  try {
    await requireAdmin();
    const ok = await service.setFeatured(id.parse(articleId), z.boolean().parse(featured));
    if (!ok) return { ok: false, error: "Article not found." };
    invalidateArticle(articleId);
    return { ok: true, data: null };
  } catch (err) {
    return failure(err);
  }
}

export async function listRevisionsAction(articleId: string): Promise<ActionResult<RevisionSummary[]>> {
  try {
    await requireAdmin();
    return { ok: true, data: await service.listRevisions(id.parse(articleId)) };
  } catch (err) {
    return failure(err);
  }
}

export async function getRevisionAction(articleId: string, revisionId: string) {
  try {
    await requireAdmin();
    const rev = await service.getRevision(id.parse(articleId), id.parse(revisionId));
    return rev ? { ok: true as const, data: rev } : { ok: false as const, error: "Revision not found." };
  } catch (err) {
    return failure(err);
  }
}

export async function restoreRevisionAction(input: { id: string; revisionId: string; baseVersion: number }): Promise<SaveResult> {
  try {
    const { user } = await requireAdmin();
    const parsed = z.object({ id, revisionId: id, baseVersion: z.number().int().min(1) }).parse(input);
    return await service.restoreRevision({ ...parsed, userId: user.id });
  } catch (err) {
    return failure(err);
  }
}

export async function listTaxonomyAction() {
  try {
    await requireAdmin();
    return { ok: true as const, data: await service.listTaxonomy() };
  } catch (err) {
    return failure(err);
  }
}

export async function ensureTagsAction(names: string[]) {
  try {
    await requireAdmin();
    const tags = await service.ensureTags(z.array(z.string().max(50)).max(20).parse(names));
    invalidate([TAGS.taxonomy]);
    return { ok: true as const, data: tags };
  } catch (err) {
    return failure(err);
  }
}
