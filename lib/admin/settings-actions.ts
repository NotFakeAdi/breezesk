"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { firstIssueMessage } from "@/components/admin/settings/issues";
import { db, schema } from "@/db";
import { logActivity } from "../activity";
import { requireAdmin } from "../auth/dal";
import { normalizeDoc } from "../content/sanitize";
import { invalidate, TAGS } from "../revalidate";
import {
  aboutSchema,
  appearanceSchema,
  generalSchema,
  navigationSchema,
  socialSchema,
  writeSetting,
  type SettingsKey,
  type SiteSettings,
} from "../settings";

/**
 * Website settings: one Server Action per settings group. Each authenticates
 * the admin, validates with the group's zod schema (writeSetting validates
 * again on write), stores the row, purges the public settings cache and
 * records the change in the activity log.
 */

export type SettingsActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Expected, user-facing failures (e.g. a chosen image was deleted meanwhile). */
class SettingsError extends Error {}

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof Error && err.name === "UnauthorizedError")
    return { ok: false, error: "Your session has expired. Sign in again in another tab, then retry." };
  if (err instanceof z.ZodError) return { ok: false, error: firstIssueMessage(err) };
  if (err instanceof SettingsError) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Image settings may only point at a finished upload in the media library. */
async function assertMediaExists(id: string | null, what: string) {
  if (!id) return;
  const [row] = await db()
    .select({ id: schema.media.id })
    .from(schema.media)
    .where(and(eq(schema.media.id, id), eq(schema.media.status, "ready")))
    .limit(1);
  if (!row) throw new SettingsError(`The ${what} is no longer in the media library. Choose another image.`);
}

async function persist<K extends SettingsKey>(key: K, value: SiteSettings[K], userId: string, summary: string) {
  const saved = await writeSetting(key, value);
  invalidate([TAGS.settings]);
  await logActivity({ userId, action: "settings.changed", entityType: "settings", summary });
  return saved;
}

export async function saveGeneralSettingsAction(
  input: z.input<typeof generalSchema>,
): Promise<SettingsActionResult<SiteSettings["general"]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = generalSchema.parse(input);
    parsed.twitterHandle = parsed.twitterHandle.replace(/^@/, "");
    await assertMediaExists(parsed.defaultOgImageId, "social sharing image");
    return { ok: true, data: await persist("general", parsed, user.id, "Updated general & SEO settings") };
  } catch (err) {
    return failure(err);
  }
}

export async function saveAppearanceSettingsAction(
  input: z.input<typeof appearanceSchema>,
): Promise<SettingsActionResult<SiteSettings["appearance"]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = appearanceSchema.parse(input);
    parsed.accent = parsed.accent.toUpperCase();
    return { ok: true, data: await persist("appearance", parsed, user.id, "Updated appearance settings") };
  } catch (err) {
    return failure(err);
  }
}

export async function saveNavigationSettingsAction(
  input: z.input<typeof navigationSchema>,
): Promise<SettingsActionResult<SiteSettings["navigation"]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = navigationSchema.parse(input);
    const summary = parsed.items.length
      ? `Updated site navigation (${parsed.items.length} link${parsed.items.length === 1 ? "" : "s"})`
      : "Cleared site navigation (falls back to categories)";
    return { ok: true, data: await persist("navigation", parsed, user.id, summary) };
  } catch (err) {
    return failure(err);
  }
}

export async function saveSocialSettingsAction(
  input: z.input<typeof socialSchema>,
): Promise<SettingsActionResult<SiteSettings["social"]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = socialSchema.parse(input);
    return { ok: true, data: await persist("social", parsed, user.id, "Updated social links") };
  } catch (err) {
    return failure(err);
  }
}

export async function saveAboutSettingsAction(
  input: z.input<typeof aboutSchema>,
): Promise<SettingsActionResult<SiteSettings["about"]>> {
  try {
    const { user } = await requireAdmin();
    const parsed = aboutSchema.parse(input);
    await assertMediaExists(parsed.portraitId, "portrait");
    // Rich content is reduced to the allow-listed node set before it is stored.
    const value = { ...parsed, content: normalizeDoc(parsed.content) };
    return { ok: true, data: await persist("about", value, user.id, "Updated the About page") };
  } catch (err) {
    return failure(err);
  }
}
