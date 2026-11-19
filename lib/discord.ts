/**
 * Discord presence helpers for the Lanyard-powered widget
 * (components/site/DiscordPresence.tsx). Pure and client-safe: no fetching here.
 *
 * Lanyard: https://github.com/Phineas/lanyard
 */

export const LANYARD_REST = "https://api.lanyard.rest/v1/users";
export const LANYARD_SOCKET = "wss://api.lanyard.rest/socket";

export type DiscordStatus = "online" | "idle" | "dnd" | "offline";

export type DiscordUser = {
  id: string;
  username: string;
  global_name?: string | null;
  display_name?: string | null;
  avatar?: string | null;
};

export type DiscordActivity = {
  type: number;
  name: string;
  id?: string;
  state?: string | null;
  details?: string | null;
  application_id?: string | number | null;
  emoji?: { name?: string; id?: string; animated?: boolean } | null;
  assets?: { large_image?: string; large_text?: string; small_image?: string; small_text?: string } | null;
};

export type SpotifyData = {
  track_id?: string | null;
  song: string;
  artist: string;
  album?: string;
  album_art_url?: string | null;
};

export type LanyardPresence = {
  discord_user: DiscordUser;
  discord_status: DiscordStatus;
  activities: DiscordActivity[];
  listening_to_spotify?: boolean;
  spotify?: SpotifyData | null;
  active_on_discord_desktop?: boolean;
  active_on_discord_mobile?: boolean;
  active_on_discord_web?: boolean;
};

export const STATUS_LABELS: Record<DiscordStatus, string> = {
  online: "Online",
  idle: "Away",
  dnd: "Do not disturb",
  offline: "Offline",
};

export const STATUS_COLORS: Record<DiscordStatus, string> = {
  online: "#23a55a",
  idle: "#f0b232",
  dnd: "#f23f43",
  offline: "#80848e",
};

const STATUSES = new Set<string>(Object.keys(STATUS_LABELS));

/** Normalises anything Lanyard sends (or omits) to one of the four statuses. */
export function normalizeStatus(value: unknown): DiscordStatus {
  return typeof value === "string" && STATUSES.has(value) ? (value as DiscordStatus) : "offline";
}

export function statusLabel(status: unknown): string {
  return STATUS_LABELS[normalizeStatus(status)];
}

export function statusColor(status: unknown): string {
  return STATUS_COLORS[normalizeStatus(status)];
}

/** Discord snowflakes are 17–20 digit numbers. */
export function isDiscordId(value: unknown): value is string {
  return typeof value === "string" && /^\d{17,20}$/.test(value);
}

export function discordProfileUrl(id: string): string {
  return `https://discord.com/users/${id}`;
}

/** Index (0–5) of the default avatar Discord shows for users without one (new username system). */
export function defaultAvatarIndex(id: string): number {
  if (!isDiscordId(id)) return 0;
  return Number((BigInt(id) >> BigInt(22)) % BigInt(6));
}

/** Avatar URL: the user's own (animated avatars as GIF), or Discord's default. */
export function discordAvatarUrl(user: Pick<DiscordUser, "id" | "avatar">, size = 128): string {
  if (user.avatar && /^(a_)?[0-9a-f]+$/i.test(user.avatar) && isDiscordId(user.id)) {
    const ext = user.avatar.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=${size}`;
  }
  return `https://cdn.discordapp.com/embed/avatars/${defaultAvatarIndex(user.id)}.png`;
}

export function displayName(user: DiscordUser): string {
  return user.global_name || user.display_name || user.username;
}

/**
 * Image for a Rich Presence asset: `mp:external/…` proxies through
 * media.discordapp.net; anything else is an app asset ID on the CDN.
 */
export function activityImageUrl(activity: DiscordActivity): string | null {
  const image = activity.assets?.large_image ?? activity.assets?.small_image;
  if (!image) return null;
  if (image.startsWith("mp:")) return `https://media.discordapp.net/${image.slice(3)}`;
  if (/^\d+$/.test(image) && activity.application_id) {
    return `https://cdn.discordapp.com/app-assets/${activity.application_id}/${image}.png?size=128`;
  }
  return null;
}

/** What the user is doing right now, reduced to one thing worth showing. */
export type ActivitySummary =
  | { kind: "spotify"; song: string; artist: string; album: string | null; art: string | null }
  | { kind: "activity"; verb: string; name: string; details: string | null; state: string | null; image: string | null }
  | { kind: "custom"; text: string; emoji: string | null; emojiUrl: string | null };

const VERBS: Record<number, string> = { 0: "Playing", 1: "Streaming", 2: "Listening to", 3: "Watching", 5: "Competing in" };

const clean = (v: string | null | undefined) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Priority: Spotify, then a game or other rich activity, then the custom status. */
export function summarizeActivity(presence: Pick<LanyardPresence, "activities" | "spotify" | "listening_to_spotify">): ActivitySummary | null {
  const activities = Array.isArray(presence.activities) ? presence.activities : [];
  const spotify = presence.spotify;
  if (presence.listening_to_spotify && spotify?.song) {
    return {
      kind: "spotify",
      song: spotify.song,
      // Lanyard joins multiple artists with "; ".
      artist: (spotify.artist ?? "").split(";").map((a) => a.trim()).filter(Boolean).join(", "),
      album: clean(spotify.album),
      art: clean(spotify.album_art_url),
    };
  }
  const rich = activities.find((a) => a.type !== 4 && a.name && VERBS[a.type] && !(a.type === 2 && a.name === "Spotify"));
  if (rich) {
    return {
      kind: "activity",
      verb: VERBS[rich.type],
      name: rich.name,
      details: clean(rich.details),
      state: clean(rich.state),
      image: activityImageUrl(rich),
    };
  }
  const custom = activities.find((a) => a.type === 4);
  if (custom) {
    const text = clean(custom.state);
    const emoji = custom.emoji;
    const emojiUrl = emoji?.id && /^\d+$/.test(emoji.id) ? `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}?size=32` : null;
    const emojiText = !emoji?.id && emoji?.name ? emoji.name : null;
    if (text || emojiText || emojiUrl) return { kind: "custom", text: text ?? "", emoji: emojiText, emojiUrl };
  }
  return null;
}

/** One-line activity text, e.g. "Listening to Song — Artist" or "Playing Chess". */
export function activityLine(summary: ActivitySummary | null): string | null {
  if (!summary) return null;
  switch (summary.kind) {
    case "spotify":
      return summary.artist ? `Listening to ${summary.song} — ${summary.artist}` : `Listening to ${summary.song}`;
    case "activity":
      return `${summary.verb} ${summary.name}`;
    case "custom":
      return [summary.emoji, summary.text].filter(Boolean).join(" ") || null;
  }
}

/** "Desktop", "Mobile" or "Web", for whichever client is active (desktop first). */
export function activeDevice(presence: Partial<LanyardPresence>): string | null {
  if (presence.active_on_discord_desktop) return "Desktop";
  if (presence.active_on_discord_mobile) return "Mobile";
  if (presence.active_on_discord_web) return "Web";
  return null;
}

/** Narrows a Lanyard payload (REST `data` or socket `d`) to a usable presence. */
export function toPresence(value: unknown): LanyardPresence | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<LanyardPresence>;
  const user = v.discord_user;
  if (!user || typeof user !== "object" || typeof user.id !== "string" || typeof user.username !== "string") return null;
  return {
    ...v,
    discord_user: user,
    discord_status: normalizeStatus(v.discord_status),
    activities: Array.isArray(v.activities) ? v.activities : [],
  } as LanyardPresence;
}

/** Reconnect delay: 1s, 2s, 4s … capped at 60s, with up to 25% jitter. */
export function backoffDelay(attempt: number, random = Math.random()): number {
  const base = Math.min(60_000, 1000 * 2 ** Math.max(0, attempt));
  return Math.round(base + base * 0.25 * random);
}
