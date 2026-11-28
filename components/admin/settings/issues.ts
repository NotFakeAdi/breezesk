import type { z } from "zod";

/**
 * Turns zod issues into short, human messages for the settings forms. The
 * same helpers run in the browser (inline validation) and in Server Actions
 * (the first problem is returned as the action error). Client-safe.
 */

type Issue = z.core.$ZodIssue;

/** Friendly names for every field the website settings and homepage sections use. */
export const FIELD_LABELS: Record<string, string> = {
  // General
  siteName: "Site name",
  tagline: "Tagline",
  description: "Description",
  authorName: "Author name",
  twitterHandle: "X handle",
  defaultOgImageId: "Social sharing image",
  footerNote: "Footer note",
  disclaimer: "Disclaimer",
  // Appearance
  accent: "Accent colour",
  paper: "Paper tone",
  typeface: "Typography",
  showReadingProgress: "Reading progress bar",
  // Navigation
  items: "Navigation",
  label: "Label",
  href: "Link",
  // Social
  links: "Social links",
  platform: "Platform",
  url: "Link",
  discordId: "Discord user ID",
  showSpotify: "Show what I'm playing",
  // About
  title: "Title",
  intro: "Introduction",
  content: "Content",
  portraitId: "Portrait",
  faqTitle: "Questions heading",
  faq: "Questions",
  question: "Question",
  answer: "Answer",
  // Announcement
  enabled: "Announcement",
  // Search engines
  indexable: "Search engine visibility",
  googleVerification: "Google verification code",
  bingVerification: "Bing verification code",
  // Homepage sections
  kicker: "Kicker",
  style: "Style",
  headline: "Headline",
  source: "Source",
  days: "Period",
  showSocial: "Social links",
  showIssueLine: "Issue line",
  articleId: "Article",
  articleIds: "Articles",
  count: "Number of articles",
  categoryId: "Category",
  text: "Text",
  attribution: "Attribution",
  linkLabel: "Link label",
};

export function describeIssue(issue: Issue, label?: string): string {
  const subject = label ?? "This field";
  switch (issue.code) {
    case "too_small": {
      const min = Number(issue.minimum);
      if (issue.origin === "string")
        return min <= 1 ? `${subject} is required.` : `${subject} needs at least ${min} characters.`;
      if (issue.origin === "array") return `${subject} needs at least ${min} item${min === 1 ? "" : "s"}.`;
      return `${subject} must be at least ${min}.`;
    }
    case "too_big": {
      const max = Number(issue.maximum);
      if (issue.origin === "string") return `${subject} must be ${max} characters or fewer.`;
      if (issue.origin === "array") return `${subject} can have at most ${max} items.`;
      return `${subject} must be at most ${max}.`;
    }
    case "invalid_type":
      return `${subject} is missing or invalid.`;
    case "invalid_value":
      return `${subject} has an unsupported value.`;
    case "invalid_format":
      if (issue.format === "uuid") return `${subject} refers to something that no longer exists.`;
      return issue.message;
    default:
      return issue.message;
  }
}

function fieldName(path: readonly PropertyKey[]): string | undefined {
  for (let i = path.length - 1; i >= 0; i--) {
    const p = path[i];
    if (typeof p === "string") return p;
  }
  return undefined;
}

export function issuePath(path: readonly PropertyKey[]): string {
  return path.map(String).join(".");
}

/** First message for each issue path (e.g. `links.2.url`). */
export function collectIssues(error: z.ZodError | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!error) return out;
  for (const issue of error.issues) {
    const key = issuePath(issue.path);
    if (key in out) continue;
    const field = fieldName(issue.path);
    out[key] = describeIssue(issue, field ? FIELD_LABELS[field] : undefined);
  }
  return out;
}

/** A single message describing the first problem, e.g. "Item 3: Link is required." */
export function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Some of the values are not valid.";
  const field = fieldName(issue.path);
  const row = issue.path.find((p): p is number => typeof p === "number");
  const message = describeIssue(issue, field ? FIELD_LABELS[field] : undefined);
  return row !== undefined ? `Item ${row + 1}: ${message}` : message;
}
