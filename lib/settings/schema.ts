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

/** Optional one-line bar above the header (e.g. "New essay: … → Read it"). Readers can dismiss it. */
export const announcementSchema = z
  .object({
    enabled: z.boolean().default(false),
    text: z.string().trim().max(140).default(""),
    linkLabel: z.string().trim().max(40).default(""),
    href: z.union([z.literal(""), href]).default(""),
  })
  .superRefine((v, ctx) => {
    if (v.enabled && !v.text) ctx.addIssue({ code: "custom", path: ["text"], message: "Write the announcement, or switch it off." });
    if (v.linkLabel && !v.href) ctx.addIssue({ code: "custom", path: ["href"], message: "Add where the link goes, or clear the link text." });
  });

export type FaqItem = { question: string; answer: string };

export const DEFAULT_FAQ: FaqItem[] = [
  {
    question: "Is any of this financial advice?",
    answer:
      "No. Everything here is my own analysis and opinion, written to think out loud. Markets carry risk: do your own research and make your own decisions.",
  },
  {
    question: "How do I follow new pieces?",
    answer:
      "Add my RSS feed to any feed reader and new pieces arrive as I publish them. No account, nothing to sign up for.",
  },
  {
    question: "Can I share or quote an article?",
    answer: "Please do. Link back to the original, and quote a passage rather than the whole piece.",
  },
];

/**
 * A search-console verification code. Accepts the bare code, the whole
 * `<meta … content="…">` tag the console shows, or the DNS form
 * `google-site-verification=…`, and keeps only the code.
 */
const verificationCode = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    const s = v.trim();
    const fromTag = /content\s*=\s*["']([^"']*)["']/i.exec(s)?.[1];
    const fromDns = /^[a-z0-9.-]+-verification=(.+)$/i.exec(s)?.[1];
    return (fromTag ?? fromDns ?? s).trim();
  },
  z
    .string()
    .max(120)
    .regex(/^[A-Za-z0-9_-]*$/, "Paste the code (or the whole meta tag) from the search console"),
);

/** Whether search engines may index the site, and the codes that prove you own it. */
export const searchSchema = z.object({
  /** Off before launch: every page says noindex and the sitemap is empty. */
  indexable: z.boolean().default(true),
  googleVerification: verificationCode.default(""),
  bingVerification: verificationCode.default(""),
});
export type SearchSettings = z.infer<typeof searchSchema>;

export const generalSchema = z.object({
  siteName: z.string().trim().min(1).max(60).default("BreezeSK"),
  tagline: z.string().trim().max(160).default("My notes on markets, ideas and the examined life."),
  description: z
    .string()
    .trim()
    .max(300)
    .default(
      "I write about markets and technical analysis, philosophy, research, and what I find along the way. My working notebook, kept in public.",
    ),
  authorName: z.string().trim().max(80).default("BreezeSK"),
  twitterHandle: z
    .string()
    .trim()
    .max(30)
    .regex(/^@?[A-Za-z0-9_]*$/, "Letters, numbers and underscores only")
    .default("breezesk_"),
  defaultOgImageId: uuid.nullable().default(null),
  footerNote: z.string().trim().max(300).default("Written and edited by me, independently."),
  disclaimer: z
    .string()
    .trim()
    .max(600)
    .default("Nothing I publish here is financial advice. Markets carry risk; do your own research."),
  announcement: announcementSchema.default({ enabled: false, text: "", linkLabel: "", href: "" }),
  search: searchSchema.default({ indexable: true, googleVerification: "", bingVerification: "" }),
});

export const appearanceSchema = z.object({
  accent: hex.default("#1F45F0"),
  paper: z.enum(["paper", "white"]).default("paper"),
  /** "sans": one grotesk everywhere (uniform, modern). "serif": Newsreader headlines and reading (the first design). */
  typeface: z.enum(["sans", "serif"]).default("sans"),
  showReadingProgress: z.boolean().default(true),
});

export const navItemSchema = z.object({ label: z.string().trim().min(1).max(40), href });
export const navigationSchema = z.object({
  items: z.array(navItemSchema).max(10).default([]),
});

/** The main four (X, Telegram, Discord, Email) come first; the footer shows them in this order. */
export const SOCIAL_PLATFORMS = [
  "x",
  "telegram",
  "discord",
  "email",
  "instagram",
  "youtube",
  "github",
  "linkedin",
  "tradingview",
  "substack",
  "website",
] as const;

export const SOCIAL_LABELS: Record<(typeof SOCIAL_PLATFORMS)[number], string> = {
  x: "X",
  discord: "Discord",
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

/** The owner's profiles, used until Settings → Social is saved. Add an email there (mailto:) when ready. */
export const DEFAULT_SOCIAL_LINKS: { platform: (typeof SOCIAL_PLATFORMS)[number]; url: string }[] = [
  { platform: "x", url: "https://x.com/breezesk_" },
  { platform: "telegram", url: "https://t.me/breezesk" },
  { platform: "discord", url: "https://discord.com/users/514455600508436491" },
];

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
    .default(DEFAULT_SOCIAL_LINKS),
  /** Numeric Discord user ID for the live presence widget (via Lanyard). Empty hides it. */
  discordId: z
    .string()
    .trim()
    .regex(/^(\d{17,20})?$/, "Use your numeric Discord user ID")
    .default("514455600508436491"),
  /** Show the Spotify "now playing" widget (hero + footer). It still hides itself until Spotify is connected. */
  showSpotify: z.boolean().default(true),
});

export const aboutSchema = z.object({
  title: z.string().trim().min(1).max(120).default("About me"),
  intro: z
    .string()
    .trim()
    .max(600)
    .default("I keep this notebook in public: on markets, on ideas, and on paying attention."),
  content: z.custom<JSONContent>((v) => !!v && typeof v === "object").default({
    type: "doc",
    content: [{ type: "paragraph" }],
  }),
  portraitId: uuid.nullable().default(null),
  faqTitle: z.string().trim().max(120).default("Questions, answered."),
  faq: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(200),
        answer: z.string().trim().min(1).max(1200),
      }),
    )
    .max(20)
    .default(DEFAULT_FAQ),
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
