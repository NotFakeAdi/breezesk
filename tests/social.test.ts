import { describe, expect, it } from "vitest";
import { emailAddress, orderSocialLinks, PRIMARY_SOCIALS } from "@/components/site/SocialIcon";
import {
  activeDevice,
  activityImageUrl,
  activityLine,
  backoffDelay,
  defaultAvatarIndex,
  discordAvatarUrl,
  discordProfileUrl,
  displayName,
  isDiscordId,
  normalizeStatus,
  STATUS_COLORS,
  statusLabel,
  summarizeActivity,
  toPresence,
  type LanyardPresence,
} from "@/lib/discord";
import { DEFAULT_SOCIAL_LINKS, SOCIAL_LABELS, SOCIAL_PLATFORMS, socialSchema, type SocialSettings } from "@/lib/settings/schema";

const OWNER = "514455600508436491";

describe("social settings schema", () => {
  it("lists the main four platforms first, in order", () => {
    expect(SOCIAL_PLATFORMS.slice(0, 4)).toEqual(["x", "telegram", "discord", "email"]);
    expect(PRIMARY_SOCIALS).toEqual(["x", "telegram", "discord", "email"]);
    for (const p of SOCIAL_PLATFORMS) expect(SOCIAL_LABELS[p]).toBeTruthy();
    expect(SOCIAL_LABELS.discord).toBe("Discord");
  });

  it("defaults to the owner's Discord ID", () => {
    expect(socialSchema.parse({})).toEqual({ links: DEFAULT_SOCIAL_LINKS, discordId: OWNER, showSpotify: true });
    expect(DEFAULT_SOCIAL_LINKS.map((l) => l.url)).toEqual(["https://x.com/breezesk_", "https://t.me/breezesk", `https://discord.com/users/${OWNER}`]);
    expect(socialSchema.safeParse({ discordId: OWNER }).success).toBe(true);
  });

  it("accepts an empty ID (hides the presence widget) and trims whitespace", () => {
    expect(socialSchema.parse({ discordId: "" }).discordId).toBe("");
    expect(socialSchema.parse({ discordId: `  ${OWNER} ` }).discordId).toBe(OWNER);
  });

  it("rejects IDs that are not 17–20 digits", () => {
    for (const bad of ["breezesk", "@breezesk", "5144556005084364x1", "12345", "123456789012345678901", "514455600508436491a"]) {
      const res = socialSchema.safeParse({ discordId: bad });
      expect(res.success, bad).toBe(false);
      if (!res.success) expect(res.error.issues[0].message).toBe("Use your numeric Discord user ID");
    }
  });

  it("accepts a Discord profile link and keeps the https rule", () => {
    const ok = socialSchema.safeParse({ links: [{ platform: "discord", url: `https://discord.com/users/${OWNER}` }] });
    expect(ok.success).toBe(true);
    const insecure = socialSchema.safeParse({ links: [{ platform: "discord", url: `http://discord.com/users/${OWNER}` }] });
    expect(insecure.success).toBe(false);
  });
});

describe("footer social helpers", () => {
  const links: SocialSettings["links"] = [
    { platform: "github", url: "https://github.com/me" },
    { platform: "email", url: "mailto:me@example.com" },
    { platform: "youtube", url: "https://youtube.com/@me" },
    { platform: "telegram", url: "https://t.me/me" },
    { platform: "x", url: "https://x.com/me" },
  ];

  it("puts X, Telegram, Discord, Email first and keeps the admin order for the rest", () => {
    expect(orderSocialLinks(links, OWNER).map((l) => l.platform)).toEqual(["x", "telegram", "discord", "email", "github", "youtube"]);
  });

  it("derives the Discord link from the presence ID only when none is set", () => {
    expect(orderSocialLinks([], OWNER)).toEqual([{ platform: "discord", url: `https://discord.com/users/${OWNER}` }]);
    const explicit = [{ platform: "discord" as const, url: "https://discord.gg/invite" }];
    expect(orderSocialLinks(explicit, OWNER)).toEqual(explicit);
    expect(orderSocialLinks([], "")).toEqual([]);
    expect(orderSocialLinks([], "not-an-id")).toEqual([]);
  });

  it("does not mutate the stored list", () => {
    const copy = structuredClone(links);
    orderSocialLinks(links, OWNER);
    expect(links).toEqual(copy);
  });

  it("extracts the email address from a mailto link", () => {
    expect(emailAddress(links)).toBe("me@example.com");
    expect(emailAddress([{ platform: "email", url: "mailto:hello%2Bsite@example.com?subject=Hi" }])).toBe("hello+site@example.com");
    expect(emailAddress([{ platform: "x", url: "https://x.com/me" }])).toBeNull();
  });
});

describe("discord helpers", () => {
  it("validates snowflakes", () => {
    expect(isDiscordId(OWNER)).toBe(true);
    expect(isDiscordId("123")).toBe(false);
    expect(isDiscordId("")).toBe(false);
    expect(isDiscordId(undefined)).toBe(false);
  });

  it("computes the default avatar index from the ID", () => {
    expect(defaultAvatarIndex(OWNER)).toBe(4);
    expect(defaultAvatarIndex("80351110224678912")).toBe(5);
    expect(defaultAvatarIndex("nope")).toBe(0);
  });

  it("builds avatar URLs (static, animated and default)", () => {
    expect(discordAvatarUrl({ id: OWNER, avatar: "334575d8d2ad0fbf05663b53b8e8c787" })).toBe(
      `https://cdn.discordapp.com/avatars/${OWNER}/334575d8d2ad0fbf05663b53b8e8c787.png?size=128`,
    );
    expect(discordAvatarUrl({ id: OWNER, avatar: "a_1234abcd" }, 64)).toBe(
      `https://cdn.discordapp.com/avatars/${OWNER}/a_1234abcd.gif?size=64`,
    );
    expect(discordAvatarUrl({ id: OWNER, avatar: null })).toBe("https://cdn.discordapp.com/embed/avatars/4.png");
    // Anything odd in the hash falls back to the default rather than building a strange URL.
    expect(discordAvatarUrl({ id: OWNER, avatar: "../evil" })).toBe("https://cdn.discordapp.com/embed/avatars/4.png");
  });

  it("labels and colours statuses, treating unknown values as offline", () => {
    expect(statusLabel("online")).toBe("Online");
    expect(statusLabel("idle")).toBe("Away");
    expect(statusLabel("dnd")).toBe("Do not disturb");
    expect(statusLabel("offline")).toBe("Offline");
    expect(statusLabel("invisible")).toBe("Offline");
    expect(normalizeStatus(undefined)).toBe("offline");
    expect(STATUS_COLORS).toEqual({ online: "#23a55a", idle: "#f0b232", dnd: "#f23f43", offline: "#80848e" });
  });

  it("links to the profile and prefers the global display name", () => {
    expect(discordProfileUrl(OWNER)).toBe(`https://discord.com/users/${OWNER}`);
    expect(displayName({ id: OWNER, username: "breezesk", global_name: "breeze" })).toBe("breeze");
    expect(displayName({ id: OWNER, username: "breezesk", global_name: null })).toBe("breezesk");
  });

  const base: LanyardPresence = {
    discord_user: { id: OWNER, username: "breezesk", global_name: "breeze", avatar: null },
    discord_status: "online",
    activities: [],
    listening_to_spotify: false,
    spotify: null,
  };

  it("summarises Spotify first", () => {
    const presence: LanyardPresence = {
      ...base,
      listening_to_spotify: true,
      spotify: { song: "Song", artist: "One; Two", album: "LP", album_art_url: "https://i.scdn.co/image/abc" },
      activities: [
        { type: 4, name: "Custom Status", state: "busy" },
        { type: 2, name: "Spotify", details: "Song", state: "One; Two" },
        { type: 0, name: "Chess" },
      ],
    };
    const summary = summarizeActivity(presence);
    expect(summary).toEqual({ kind: "spotify", song: "Song", artist: "One, Two", album: "LP", art: "https://i.scdn.co/image/abc" });
    expect(activityLine(summary)).toBe("Listening to Song — One, Two");
  });

  it("summarises a game, then a custom status", () => {
    const game = summarizeActivity({
      ...base,
      activities: [
        { type: 4, name: "Custom Status", state: "hi" },
        {
          type: 0,
          name: "Chess",
          details: "Rated blitz",
          application_id: "123",
          assets: { large_image: "mp:external/abc/https/example.com/a.png" },
        },
      ],
    });
    expect(game).toMatchObject({ kind: "activity", verb: "Playing", name: "Chess", details: "Rated blitz" });
    expect(game && game.kind === "activity" ? game.image : null).toBe("https://media.discordapp.net/external/abc/https/example.com/a.png");
    expect(activityLine(game)).toBe("Playing Chess");

    const custom = summarizeActivity({ ...base, activities: [{ type: 4, name: "Custom Status", state: "Reading charts", emoji: { name: "📈" } }] });
    expect(custom).toEqual({ kind: "custom", text: "Reading charts", emoji: "📈", emojiUrl: null });
    expect(activityLine(custom)).toBe("📈 Reading charts");

    expect(summarizeActivity(base)).toBeNull();
    expect(activityLine(null)).toBeNull();
  });

  it("resolves Rich Presence asset images", () => {
    expect(activityImageUrl({ type: 0, name: "G", application_id: "42", assets: { large_image: "987654" } })).toBe(
      "https://cdn.discordapp.com/app-assets/42/987654.png?size=128",
    );
    expect(activityImageUrl({ type: 0, name: "G" })).toBeNull();
    expect(activityImageUrl({ type: 2, name: "Spotify", assets: { large_image: "spotify:ab67616d" } })).toBeNull();
  });

  it("narrows Lanyard payloads and reports the active device", () => {
    expect(toPresence(null)).toBeNull();
    expect(toPresence({})).toBeNull();
    const p = toPresence({ discord_user: { id: OWNER, username: "breezesk" }, discord_status: "idle", active_on_discord_desktop: true });
    expect(p?.discord_status).toBe("idle");
    expect(p?.activities).toEqual([]);
    expect(activeDevice(p ?? {})).toBe("Desktop");
    expect(activeDevice({ active_on_discord_mobile: true })).toBe("Mobile");
    expect(activeDevice({})).toBeNull();
  });

  it("backs off exponentially with a cap", () => {
    expect(backoffDelay(0, 0)).toBe(1000);
    expect(backoffDelay(3, 0)).toBe(8000);
    expect(backoffDelay(20, 0)).toBe(60_000);
    expect(backoffDelay(0, 1)).toBe(1250);
  });
});
