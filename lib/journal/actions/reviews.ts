"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth/dal";
import { PUBLICATIONS, REVIEW_KINDS, REVIEW_SCOPES } from "../constants";
import { monthBounds, weekBounds } from "../reports";
import { type ActionResult, failure, invalidateJournal, logJournal } from "../server/common";

const reviewInput = z.object({
  kind: z.enum(REVIEW_KINDS),
  scope: z.enum(REVIEW_SCOPES),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a period."),
  title: z.string().trim().max(200).default(""),
  reflection: z.record(z.string(), z.string().trim().max(10_000)).default({}),
  publication: z.enum(PUBLICATIONS).default("draft"),
});

export async function saveReviewAction(input: z.input<typeof reviewInput>): Promise<ActionResult<{ slug: string }>> {
  try {
    const { user } = await requireAdmin();
    const data = reviewInput.parse(input);
    const { to: periodEnd } = data.kind === "weekly" ? weekBounds(data.periodStart) : monthBounds(data.periodStart);
    const slug = `${data.kind}-${data.scope}-${data.periodStart}`;

    const [existing] = await db()
      .select({ publishedAt: schema.tjReviews.publishedAt })
      .from(schema.tjReviews)
      .where(and(eq(schema.tjReviews.kind, data.kind), eq(schema.tjReviews.scope, data.scope), eq(schema.tjReviews.periodStart, data.periodStart)))
      .limit(1);
    const publishedAt = data.publication === "published" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null);

    await db()
      .insert(schema.tjReviews)
      .values({ kind: data.kind, scope: data.scope, periodStart: data.periodStart, periodEnd, slug, title: data.title, reflection: data.reflection, publication: data.publication, publishedAt })
      .onConflictDoUpdate({
        target: [schema.tjReviews.kind, schema.tjReviews.scope, schema.tjReviews.periodStart],
        set: { title: data.title, reflection: data.reflection, publication: data.publication, publishedAt, periodEnd },
      });

    invalidateJournal();
    await logJournal(user.id, `Saved the ${data.kind} ${data.scope} review for ${data.periodStart}`, "review", slug);
    return { ok: true, data: { slug } };
  } catch (err) {
    return failure(err);
  }
}
