import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export type ActivityAction =
  | "article.created"
  | "article.published"
  | "article.updated"
  | "article.scheduled"
  | "article.unpublished"
  | "article.archived"
  | "article.restored"
  | "article.duplicated"
  | "article.deleted"
  | "article.saved"
  | "category.changed"
  | "tag.changed"
  | "media.changed"
  | "settings.changed"
  | "journal.changed"
  | "auth.login"
  | "auth.session_revoked"
  | "auth.password_changed";

export async function logActivity(entry: {
  userId: string | null;
  action: ActivityAction;
  entityType: string;
  entityId?: string | null;
  summary: string;
}) {
  try {
    await db()
      .insert(schema.activityLog)
      .values({ ...entry, entityId: entry.entityId ?? null, summary: entry.summary.slice(0, 300) });
  } catch (err) {
    // Activity logging must never break the operation it describes.
    console.error("activity log failed", err);
  }
}

export async function recentActivity(limit = 20) {
  return db()
    .select({
      id: schema.activityLog.id,
      action: schema.activityLog.action,
      entityType: schema.activityLog.entityType,
      entityId: schema.activityLog.entityId,
      summary: schema.activityLog.summary,
      createdAt: schema.activityLog.createdAt,
      userName: schema.users.name,
    })
    .from(schema.activityLog)
    .leftJoin(schema.users, eq(schema.users.id, schema.activityLog.userId))
    .orderBy(desc(schema.activityLog.createdAt))
    .limit(limit);
}
