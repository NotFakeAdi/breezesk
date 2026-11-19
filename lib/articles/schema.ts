import { z } from "zod";
import type { JSONContent } from "../content/types";

/** Client-safe types and validation shared by the editor and the server. */

export const ARTICLE_LAYOUTS = ["standard", "feature", "essay"] as const;
export const LAYOUT_LABELS: Record<(typeof ARTICLE_LAYOUTS)[number], { label: string; description: string }> = {
  standard: { label: "Standard", description: "Headline, standfirst, cover image above a centred reading column." },
  feature: { label: "Feature", description: "Full-bleed cover image with an oversized headline. For big pieces." },
  essay: { label: "Essay", description: "Type-led, no large cover. A drop cap and a quiet, literary page." },
};

export type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

export const STATUS_LABELS: Record<ArticleStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

const uuid = z.uuid();

export const editorStateSchema = z.object({
  title: z.string().max(300).default(""),
  slug: z.string().trim().max(80).default(""),
  excerpt: z.string().max(600).default(""),
  content: z.custom<JSONContent>((v) => !!v && typeof v === "object"),
  coverImageId: uuid.nullable().default(null),
  categoryId: uuid.nullable().default(null),
  tagIds: z.array(uuid).max(20).default([]),
  layout: z.enum(ARTICLE_LAYOUTS).default("standard"),
  showToc: z.boolean().default(true),
  seoTitle: z.string().max(120).default(""),
  seoDescription: z.string().max(320).default(""),
  ogImageId: uuid.nullable().default(null),
  canonicalUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), { message: "Canonical URL must be an https:// URL" })
    .default(""),
  featured: z.boolean().default(false),
});

export type EditorState = z.infer<typeof editorStateSchema>;

/** Everything the editor page needs to boot. */
export type EditorArticle = {
  id: string;
  status: ArticleStatus;
  version: number;
  publishedAt: string | null;
  revisedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** True when a published/scheduled article has saved edits not yet live. */
  hasPendingChanges: boolean;
  /** The live slug (for "View article" links). */
  liveSlug: string;
  state: EditorState;
};

export type SaveResult =
  | { ok: true; version: number; savedAt: string; slug: string }
  | { ok: false; error: string; code?: "conflict" | "slug_taken" | "invalid" | "not_found" | "unauthorised"; current?: EditorArticle };

export type RevisionSummary = {
  id: string;
  reason: "autosave" | "manual" | "publish" | "update" | "restore";
  title: string;
  wordCount: number;
  createdAt: string;
  createdBy: string | null;
};
