import { z } from "zod";
import type { JSONContent } from "../content/types";

/**
 * Website settings: each key is stored as one JSON row in `site_settings` and
 * validated with these schemas on read and write. Client-safe (no DB access).
 */

const uuid = z.uuid();
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #C8381E");
const href = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((v) => !/[\\\x00-\x1f\x7f]/.test(v), { message: "Links cannot contain backslashes or control characters" })
  .refine((v) => (v.startsWith("/") && !v.startsWith("//")) || /^https?:\/\//.test(v) || v.startsWith("mailto:"), {
    message: "Use a site path (/about) or a full https:// URL",
  });

export const generalSchema = z.object({
  siteName: z.string().trim().min(1).max(60).default("BreezeSK"),
  tagline: z.string().trim().max(160).default("A personal magazine of markets, ideas and the examined life."),
  description: z
    .string()
    .trim()
    .max(300)
    .default(
      "BreezeSK is an independent digital magazine: technical analysis and market notes, philosophy, research, discoveries and a working journal.",
    ),
  authorName: z.string().trim().max(80).default("BreezeSK"),
  twitterHandle: z
    .string()
    .trim()
    .max(30)
    .regex(/^@?[A-Za-z0-9_]*$/, "Letters, numbers and underscores only")
    .default(""),
  defaultOgImageId: uuid.nullable().default(null),
  footerNote: z.string().trim().max(300).default("Written and edited independently."),
  disclaimer: z
    .string()
    .trim()
    .max(600)
    .default("Nothing published here is financial advice. Markets carry risk; do your own research."),
});

export const appearanceSchema = z.object({
  accent: hex.default("#C8381E"),
  paper: z.enum(["paper", "white"]).default("paper"),
  showReadingProgress: z.boolean().default(true),
});

export const navItemSchema = z.object({ label: z.string().trim().min(1).max(40), href });
export const navigationSchema = z.object({
  items: z.array(navItemSchema).max(10).default([]),
});

export const SOCIAL_PLATFORMS = [
  "x",
  "instagram",
  "youtube",
  "github",
  "linkedin",
  "tradingview",
  "telegram",
  "substack",
  "email",
  "website",
] as const;

export const SOCIAL_LABELS: Record<(typeof SOCIAL_PLATFORMS)[number], string> = {
  x: "X",
  instagram: "Instagram",
  youtube: "YouTube",
  github: "GitHub",
  linkedin: "LinkedIn",
  tradingview: "TradingView",
  telegram: "Telegram",
  substack: "Substack",
  email: "Email",
  website: "Website",
};

export const socialSchema = z.object({
  links: z
    .array(
      z.object({
        platform: z.enum(SOCIAL_PLATFORMS),
        url: z
          .string()
          .trim()
          .max(500)
          .refine((v) => /^https:\/\//.test(v) || /^mailto:[^\s@]+@[^\s@]+$/.test(v), {
            message: "Use an https:// link (or mailto: for email)",
          }),
      }),
    )
    .max(12)
    .default([]),
});

export const aboutSchema = z.object({
  title: z.string().trim().min(1).max(120).default("About BreezeSK"),
  intro: z
    .string()
    .trim()
    .max(600)
    .default("A notebook kept in public — on markets, on ideas, and on paying attention."),
  content: z.custom<JSONContent>((v) => !!v && typeof v === "object").default({
    type: "doc",
    content: [{ type: "paragraph" }],
  }),
  portraitId: uuid.nullable().default(null),
});

export const SETTINGS_SCHEMAS = {
  general: generalSchema,
  appearance: appearanceSchema,
  navigation: navigationSchema,
  social: socialSchema,
  about: aboutSchema,
} as const;

export type SettingsKey = keyof typeof SETTINGS_SCHEMAS;
export type GeneralSettings = z.infer<typeof generalSchema>;
export type AppearanceSettings = z.infer<typeof appearanceSchema>;
export type NavigationSettings = z.infer<typeof navigationSchema>;
export type SocialSettings = z.infer<typeof socialSchema>;
export type AboutSettings = z.infer<typeof aboutSchema>;

export type SiteSettings = {
  general: GeneralSettings;
  appearance: AppearanceSettings;
  navigation: NavigationSettings;
  social: SocialSettings;
  about: AboutSettings;
};

/** Parses a stored value, falling back to defaults field-by-field if it is invalid. */
export function parseSetting<K extends SettingsKey>(key: K, value: unknown): SiteSettings[K] {
  const schema = SETTINGS_SCHEMAS[key];
  const parsed = schema.safeParse(value ?? {});
  if (parsed.success) return parsed.data as SiteSettings[K];
  return schema.parse({}) as SiteSettings[K];
}
