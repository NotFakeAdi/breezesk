"use server";

import { z } from "zod";
import { firstIssueMessage } from "@/components/admin/settings/issues";
import { logActivity } from "../activity";
import { listAdminArticles } from "../articles/service";
import { requireAdmin } from "../auth/dal";
import { isSectionType, SECTION_META } from "../homepage/schema";
import { invalidate, TAGS } from "../revalidate";
import * as home from "./homepage";
import type { AdminSection, ArticleRef } from "./homepage";

/**
 * Server Actions for the homepage layout. Every action authenticates, validates
 * with zod (section configs against SECTION_SCHEMAS), writes, purges the public
 * homepage cache and logs the change. Structural actions return the full,
 * freshly ordered section list so the editor never drifts from the database.
 */

export type HomepageActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

const sectionId = z.uuid("Unknown section.");
const titleSchema = z.string().trim().max(120, "Keep the heading to 120 characters or fewer.");
const STALE = "The homepage layout was changed somewhere else (another tab or device). Reload the page to see the latest version.";

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof Error && err.name === "UnauthorizedError")
    return { ok: false, error: "Your session has expired. Sign in again in another tab, then retry." };
  if (err instanceof z.ZodError) return { ok: false, error: firstIssueMessage(err) };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

function typeLabel(type: string) {
  return isSectionType(type) ? SECTION_META[type].label : `“${type}”`;
}

async function changed(userId: string, summary: string) {
  invalidate([TAGS.homepage]);
  await logActivity({ userId, action: "settings.changed", entityType: "homepage", summary });
}

export async function createDefaultLayoutAction(): Promise<HomepageActionResult<AdminSection[]>> {
  try {
    const { user } = await requireAdmin();
    const result = await home.createDefaultLayout();
    if (result.created) await changed(user.id, "Created the homepage layout from the default");
    return { ok: true, data: result.sections };
  } catch (err) {
    return failure(err);
  }
}

export async function resetHomepageLayoutAction(): Promise<HomepageActionResult<AdminSection[]>> {
  try {
    const { user } = await requireAdmin();
    const list = await home.resetToDefaultLayout();
    await changed(user.id, "Reset the homepage to the default layout");
    return { ok: true, data: list };
  } catch (err) {
    return failure(err);
  }
}

export async function addSectionAction(input: {
  type: string;
  title: string;
  config: unknown;
}): Promise<HomepageActionResult<{ id: string; sections: AdminSection[] }>> {
  try {
    const { user } = await requireAdmin();
    const parsed = z
      .object({
        type: z.string().refine(isSectionType, "Unknown section type."),
        title: titleSchema,
      })
      .parse({ type: input.type, title: input.title });
    if (!isSectionType(parsed.type)) return { ok: false, error: "Unknown section type." };
    const config = await home.cleanSectionConfig(parsed.type, input.config);
    if (!config.ok) return config;
    const result = await home.addSection({ type: parsed.type, title: parsed.title, config: config.config });
    await changed(user.id, `Added a “${SECTION_META[parsed.type].label}” section to the homepage`);
    return { ok: true, data: result };
  } catch (err) {
    return failure(err);
  }
}

export async function updateSectionAction(input: {
  id: string;
  title: string;
  config: unknown;
}): Promise<HomepageActionResult<AdminSection[]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = z.object({ id: sectionId, title: titleSchema }).parse({ id: input.id, title: input.title });
    const current = await home.getSection(parsed.id);
    if (!current) return { ok: false, error: "This section no longer exists. Reload the page." };
    if (!isSectionType(current.type)) return { ok: false, error: "This section type is no longer supported. Delete it instead." };
    const config = await home.cleanSectionConfig(current.type, input.config);
    if (!config.ok) return config;
    const list = await home.updateSection(parsed.id, { title: parsed.title, config: config.config });
    if (!list) return { ok: false, error: "This section no longer exists. Reload the page." };
    await changed(user.id, `Edited the “${SECTION_META[current.type].label}” homepage section`);
    return { ok: true, data: list };
  } catch (err) {
    return failure(err);
  }
}

export async function setSectionEnabledAction(id: string, enabled: boolean): Promise<HomepageActionResult<AdminSection[]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = z.object({ id: sectionId, enabled: z.boolean() }).parse({ id, enabled });
    const current = await home.getSection(parsed.id);
    if (!current) return { ok: false, error: "This section no longer exists. Reload the page." };
    const list = await home.setSectionEnabled(parsed.id, parsed.enabled);
    if (!list) return { ok: false, error: "This section no longer exists. Reload the page." };
    await changed(user.id, `${parsed.enabled ? "Showed" : "Hid"} the “${typeLabel(current.type)}” homepage section`);
    return { ok: true, data: list };
  } catch (err) {
    return failure(err);
  }
}

export async function reorderSectionsAction(ids: string[]): Promise<HomepageActionResult<AdminSection[]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = z.array(sectionId).max(100).parse(ids);
    const list = await home.reorderSections(parsed);
    if (!list) return { ok: false, error: STALE };
    await changed(user.id, "Reordered the homepage sections");
    return { ok: true, data: list };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteSectionAction(id: string): Promise<HomepageActionResult<AdminSection[]>> {
  try {
    const { user } = await requireAdmin();
    const result = await home.deleteSection(sectionId.parse(id));
    if (!result) return { ok: false, error: "This section was already deleted. Reload the page." };
    await changed(user.id, `Removed the “${typeLabel(result.deleted.type)}” section from the homepage`);
    return { ok: true, data: result.sections };
  } catch (err) {
    return failure(err);
  }
}

/** Published articles for the featured / collection pickers (latest first). */
export async function searchPublishedArticlesAction(query: string): Promise<HomepageActionResult<ArticleRef[]>> {
  try {
    await requireAdmin();
    const q = z.string().trim().max(100).parse(query ?? "");
    const result = await listAdminArticles({ status: "published", q: q || undefined, pageSize: 12, sort: "published" });
    return {
      ok: true,
      data: result.items.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        status: r.status,
        publishedAt: r.publishedAt,
        categoryName: r.categoryName,
      })),
    };
  } catch (err) {
    return failure(err);
  }
}
