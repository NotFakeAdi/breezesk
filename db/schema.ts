import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { JSONContent } from "../lib/content/types";

/* ------------------------------------------------------------------ */
/*  Custom types                                                       */
/* ------------------------------------------------------------------ */

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ------------------------------------------------------------------ */
/*  Enums                                                              */
/* ------------------------------------------------------------------ */

export const articleStatus = pgEnum("article_status", [
  "draft",
  "scheduled",
  "published",
  "archived",
]);

export const userRole = pgEnum("user_role", ["owner", "editor"]);

export const revisionReason = pgEnum("revision_reason", [
  "autosave",
  "manual",
  "publish",
  "update",
  "restore",
]);

export const mediaStatus = pgEnum("media_status", ["pending", "ready"]);

/* ------------------------------------------------------------------ */
/*  Auth                                                               */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Always stored lower-cased and trimmed. */
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("owner"),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_key").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 (hex) of the session token. The raw token only ever lives in the cookie. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    userAgent: text("user_agent"),
    /** HMAC of the client IP; never the raw address. */
    ipHash: text("ip_hash"),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Normalised email that was attempted. */
    identifier: text("identifier").notNull(),
    ipHash: text("ip_hash").notNull(),
    success: boolean("success").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("login_attempts_identifier_idx").on(t.identifier, t.createdAt),
    index("login_attempts_ip_idx").on(t.ipHash, t.createdAt),
  ],
);

/* ------------------------------------------------------------------ */
/*  Taxonomy                                                           */
/* ------------------------------------------------------------------ */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("categories_slug_key").on(t.slug), index("categories_position_idx").on(t.position)],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    ...timestamps,
  },
  (t) => [uniqueIndex("tags_slug_key").on(t.slug)],
);

/* ------------------------------------------------------------------ */
/*  Media                                                              */
/* ------------------------------------------------------------------ */

export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Object-storage key, e.g. `media/2026/11/<id>.jpg`. */
    storageKey: text("storage_key").notNull(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    width: integer("width"),
    height: integer("height"),
    alt: text("alt").notNull().default(""),
    caption: text("caption").notNull().default(""),
    credit: text("credit").notNull().default(""),
    /** Tiny base64 WebP used as a blur placeholder. */
    blurDataUrl: text("blur_data_url"),
    status: mediaStatus("status").notNull().default("pending"),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("media_storage_key_key").on(t.storageKey),
    index("media_created_idx").on(t.createdAt),
    index("media_status_idx").on(t.status),
  ],
);

/* ------------------------------------------------------------------ */
/*  Articles                                                           */
/* ------------------------------------------------------------------ */

export type ArticleLayout = "standard" | "feature" | "essay";

/**
 * Pending edits to a published or scheduled article. Autosave writes here so
 * half-finished edits never reach readers; "Update" applies them.
 */
export type ArticleWorkingCopy = {
  title: string;
  slug: string;
  excerpt: string;
  content: JSONContent;
  coverImageId: string | null;
  categoryId: string | null;
  tagIds: string[];
  layout: ArticleLayout;
  showToc: boolean;
  seoTitle: string;
  seoDescription: string;
  ogImageId: string | null;
  canonicalUrl: string;
  featured: boolean;
  savedAt: string;
};

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull().default(""),
    slug: text("slug").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    content: jsonb("content").$type<JSONContent>().notNull(),
    /** Plain text extracted from `content`; powers search, reading time and fallbacks. */
    contentText: text("content_text").notNull().default(""),
    wordCount: integer("word_count").notNull().default(0),
    readingMinutes: integer("reading_minutes").notNull().default(1),

    coverImageId: uuid("cover_image_id").references(() => media.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),

    status: articleStatus("status").notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    layout: text("layout").$type<ArticleLayout>().notNull().default("standard"),
    showToc: boolean("show_toc").notNull().default(true),

    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    ogImageId: uuid("og_image_id").references(() => media.id, { onDelete: "set null" }),
    canonicalUrl: text("canonical_url").notNull().default(""),

    /** For published articles: when it went live. For scheduled: when it will. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Last time live content changed after first publication. */
    revisedAt: timestamp("revised_at", { withTimezone: true }),

    workingCopy: jsonb("working_copy").$type<ArticleWorkingCopy>(),
    /** Optimistic-concurrency counter, bumped on every write from the editor. */
    version: integer("version").notNull().default(1),

    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`setweight(to_tsvector('english', coalesce(title, '')), 'A') || setweight(to_tsvector('english', coalesce(excerpt, '')), 'B') || setweight(to_tsvector('english', coalesce(content_text, '')), 'C')`,
    ),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("articles_slug_key").on(t.slug),
    index("articles_status_published_idx").on(t.status, t.publishedAt),
    index("articles_category_idx").on(t.categoryId),
    index("articles_featured_idx").on(t.featured),
    index("articles_updated_idx").on(t.updatedAt),
    index("articles_search_idx").using("gin", t.searchVector),
  ],
);

export const articleTags = pgTable(
  "article_tags",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.tagId] }), index("article_tags_tag_idx").on(t.tagId)],
);

/** Old slugs keep working after a rename (permanent redirect). */
export const articleSlugHistory = pgTable(
  "article_slug_history",
  {
    slug: text("slug").primaryKey(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("article_slug_history_article_idx").on(t.articleId)],
);

export type RevisionSnapshot = Omit<ArticleWorkingCopy, "savedAt">;

export const articleRevisions = pgTable(
  "article_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    reason: revisionReason("reason").notNull(),
    title: text("title").notNull(),
    wordCount: integer("word_count").notNull().default(0),
    snapshot: jsonb("snapshot").$type<RevisionSnapshot>().notNull(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("article_revisions_article_idx").on(t.articleId, t.createdAt)],
);

/* ------------------------------------------------------------------ */
/*  Website configuration                                              */
/* ------------------------------------------------------------------ */

/**
 * Server-generated secrets (e.g. the HMAC key used when AUTH_SECRET is not
 * set in the environment). Never exposed through settings or the CMS.
 */
export const appSecrets = pgTable("app_secrets", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const homepageSections = pgTable(
  "homepage_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").notNull(),
    title: text("title").notNull().default(""),
    enabled: boolean("enabled").notNull().default(true),
    position: integer("position").notNull().default(0),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    ...timestamps,
  },
  (t) => [index("homepage_sections_position_idx").on(t.position)],
);

/* ------------------------------------------------------------------ */
/*  Analytics (aggregated, no personal data)                           */
/* ------------------------------------------------------------------ */

export const articleViewsDaily = pgTable(
  "article_views_daily",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    views: integer("views").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.day] }), index("article_views_daily_day_idx").on(t.day)],
);

export const siteViewsDaily = pgTable(
  "site_views_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    /** Coarse page group: home, article, category, tag, archive, search, about, other. */
    pathGroup: text("path_group").notNull(),
    views: integer("views").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.pathGroup] })],
);

export const referrersDaily = pgTable(
  "referrers_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    /** Referring host only (e.g. `news.ycombinator.com`); never a full URL. */
    host: text("host").notNull(),
    views: integer("views").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.host] })],
);

/* ------------------------------------------------------------------ */
/*  Activity log                                                       */
/* ------------------------------------------------------------------ */

export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_log_created_idx").on(t.createdAt)],
);
