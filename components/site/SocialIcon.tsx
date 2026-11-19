import type { SocialSettings, SOCIAL_PLATFORMS } from "@/lib/settings/schema";

type Platform = (typeof SOCIAL_PLATFORMS)[number];
type SocialLink = SocialSettings["links"][number];

/**
 * Single-path glyphs on a 24×24 grid. Brand marks follow Simple Icons
 * (CC0); email and website are drawn as strokes to match their weight.
 */
const ICONS: Record<Platform, { d: string; stroke?: boolean; viewBox?: string }> = {
  x: {
    d: "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z",
  },
  telegram: {
    // The plane from the Simple Icons mark, framed on its own so it reads at the same size as the others.
    viewBox: "3.55 5.1 15 15",
    d: "M16.906 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635Z",
  },
  discord: {
    d: "M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z",
  },
  email: {
    d: "M4 5.5h16A1.5 1.5 0 0 1 21.5 7v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 17V7A1.5 1.5 0 0 1 4 5.5Zm-1 1.25 9 6.5 9-6.5",
    stroke: true,
  },
  instagram: {
    d: "M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm.1 1.9a3.7 3.7 0 0 0-3.7 3.7v8.8a3.7 3.7 0 0 0 3.7 3.7h8.8a3.7 3.7 0 0 0 3.7-3.7V7.6a3.7 3.7 0 0 0-3.7-3.7H7.6ZM12 7.4a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2Zm0 1.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Zm5.3-3.8a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z",
  },
  youtube: {
    d: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z",
  },
  github: {
    d: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  },
  linkedin: {
    viewBox: "1.86 1.88 20 20",
    d: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452Z",
  },
  tradingview: {
    d: "M15.865 8.279a2.452 2.452 0 1 1-4.904 0 2.452 2.452 0 0 1 4.904 0ZM9.75 6H0v4.904h4.846v7.269H9.75V6Zm8.596 0H24l-5.106 12.173H13.24L18.346 6Z",
  },
  substack: {
    d: "M22.539 8.242H1.46V5.406h21.08v2.836ZM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46ZM22.54 0H1.46v2.836h21.08V0Z",
  },
  website: {
    d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3Z",
    stroke: true,
  },
};

/** A platform glyph in `currentColor`. Decorative: give the surrounding link an accessible name. */
export function SocialIcon({ platform, className = "size-[18px]" }: { platform: Platform; className?: string }) {
  const icon = ICONS[platform] ?? ICONS.website;
  return (
    <svg
      viewBox={icon.viewBox ?? "0 0 24 24"}
      aria-hidden="true"
      focusable="false"
      className={className}
      {...(icon.stroke
        ? { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }
        : { fill: "currentColor" })}
    >
      <path d={icon.d} {...(icon.stroke ? {} : { fillRule: "evenodd" as const, clipRule: "evenodd" as const })} />
    </svg>
  );
}

/** The footer's leading platforms, in this order; everything else keeps the admin's order. */
export const PRIMARY_SOCIALS: readonly Platform[] = ["x", "telegram", "discord", "email"];

/**
 * Orders social links for display (X, Telegram, Discord, Email first) and adds
 * a Discord profile link from the presence ID when no Discord link is set.
 */
export function orderSocialLinks(links: readonly SocialLink[], discordId?: string): SocialLink[] {
  const list = [...links];
  if (discordId && /^\d{17,20}$/.test(discordId) && !list.some((l) => l.platform === "discord")) {
    list.push({ platform: "discord", url: `https://discord.com/users/${discordId}` });
  }
  const rank = (p: Platform) => {
    const i = PRIMARY_SOCIALS.indexOf(p);
    return i === -1 ? PRIMARY_SOCIALS.length : i;
  };
  // Array.prototype.sort is stable, so ties keep the admin's order.
  return list.sort((a, b) => rank(a.platform) - rank(b.platform));
}

/** The address from the first `mailto:` email link, or null. */
export function emailAddress(links: readonly SocialLink[]): string | null {
  const link = links.find((l) => l.platform === "email" && l.url.startsWith("mailto:"));
  if (!link) return null;
  const raw = link.url.slice("mailto:".length).split("?")[0];
  let address = raw;
  try {
    address = decodeURIComponent(raw);
  } catch {
    // keep the raw value
  }
  return /^[^\s@]+@[^\s@]+$/.test(address) ? address : null;
}
