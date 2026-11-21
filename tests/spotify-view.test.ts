import { describe, expect, it } from "vitest";
import { socialSchema } from "@/lib/settings/schema";
import {
  accessibleLabel,
  albumAlt,
  cardLabel,
  formatTime,
  hasTrack,
  httpsUrl,
  interpolateProgress,
  MIN_REFETCH_MS,
  nextFetchDelay,
  pillLine,
  pillVerb,
  POLL_MS,
  progressRatio,
  spotifyNotice,
  timeAgo,
  toNowPlaying,
  trackLine,
  trackToShow,
  type NowPlayingTrack,
} from "@/lib/spotify-view";

const NOW = Date.parse("2026-11-20T12:00:00Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const track = (patch: Partial<NowPlayingTrack> = {}): NowPlayingTrack => ({
  isPlaying: true,
  title: "Teardrop",
  artist: "Massive Attack",
  album: "Mezzanine",
  albumArt: "https://i.scdn.co/image/ab67616d0000b273",
  url: "https://open.spotify.com/track/67Hna13dNDkZvBpTXRIaOJ",
  progressMs: 60_000,
  durationMs: 330_000,
  playedAt: null,
  ...patch,
});

describe("formatTime", () => {
  it("formats m:ss with zero-padded seconds", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(999)).toBe("0:00");
    expect(formatTime(1_000)).toBe("0:01");
    expect(formatTime(61_000)).toBe("1:01");
    expect(formatTime(185_400)).toBe("3:05");
    expect(formatTime(59 * MINUTE + 59_000)).toBe("59:59");
  });

  it("adds hours past an hour", () => {
    expect(formatTime(HOUR)).toBe("1:00:00");
    expect(formatTime(HOUR + 2 * MINUTE + 3_000)).toBe("1:02:03");
  });

  it("reads 0:00 for negative or invalid input", () => {
    expect(formatTime(-5_000)).toBe("0:00");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});

describe("interpolateProgress", () => {
  it("advances with elapsed time while playing", () => {
    expect(interpolateProgress(track(), 0)).toBe(60_000);
    expect(interpolateProgress(track(), 5_000)).toBe(65_000);
  });

  it("is clamped to the track's duration", () => {
    expect(interpolateProgress(track({ progressMs: 328_000 }), 10_000)).toBe(330_000);
    expect(interpolateProgress(track(), 10 * HOUR)).toBe(330_000);
  });

  it("stands still when paused or last played", () => {
    expect(interpolateProgress(track({ isPlaying: false }), 30_000)).toBe(60_000);
  });

  it("ignores negative elapsed time and negative progress", () => {
    expect(interpolateProgress(track(), -5_000)).toBe(60_000);
    expect(interpolateProgress(track({ progressMs: -100 }), 0)).toBe(0);
  });

  it("does not clamp when the duration is unknown", () => {
    expect(interpolateProgress(track({ durationMs: 0 }), 5_000)).toBe(65_000);
  });
});

describe("progressRatio", () => {
  it("returns a 0–1 share", () => {
    expect(progressRatio(0, 200_000)).toBe(0);
    expect(progressRatio(50_000, 200_000)).toBe(0.25);
    expect(progressRatio(250_000, 200_000)).toBe(1);
    expect(progressRatio(-1, 200_000)).toBe(0);
    expect(progressRatio(10_000, 0)).toBe(0);
  });
});

describe("nextFetchDelay", () => {
  it("polls every 5s when nothing is about to change", () => {
    expect(POLL_MS).toBe(5_000);
    expect(nextFetchDelay(null)).toBe(POLL_MS);
    expect(nextFetchDelay(track({ isPlaying: false }))).toBe(POLL_MS);
    expect(nextFetchDelay(track({ progressMs: 0 }))).toBe(POLL_MS);
    // 10s left is further away than the regular poll.
    expect(nextFetchDelay(track({ progressMs: 320_000 }))).toBe(POLL_MS);
  });

  it("asks again just after the playing track ends when that comes sooner", () => {
    // 3s left → 4s.
    expect(nextFetchDelay(track({ progressMs: 327_000 }))).toBe(4_000);
    // 3s left at fetch time, 0.5s since → 3.5s.
    expect(nextFetchDelay(track({ progressMs: 327_000 }), 500)).toBe(3_500);
  });

  it("never asks sooner than the minimum gap, even for a stale response", () => {
    expect(nextFetchDelay(track({ progressMs: 330_000 }))).toBe(MIN_REFETCH_MS);
    expect(nextFetchDelay(track({ progressMs: 329_000 }), 60_000)).toBe(MIN_REFETCH_MS);
  });
});

describe("timeAgo", () => {
  it("uses short relative units", () => {
    expect(timeAgo(NOW - 20_000, NOW)).toBe("just now");
    expect(timeAgo(NOW - 5 * MINUTE, NOW)).toBe("5m ago");
    expect(timeAgo(NOW - 2 * HOUR, NOW)).toBe("2h ago");
    expect(timeAgo(NOW - 2 * HOUR - 59 * MINUTE, NOW)).toBe("2h ago");
    expect(timeAgo(NOW - 3 * DAY, NOW)).toBe("3d ago");
    expect(timeAgo(NOW - 15 * DAY, NOW)).toBe("2w ago");
    expect(timeAgo(NOW - 70 * DAY, NOW)).toBe("2mo ago");
    expect(timeAgo(NOW - 362 * DAY, NOW)).toBe("1y ago");
    expect(timeAgo(NOW - 800 * DAY, NOW)).toBe("2y ago");
  });

  it("accepts ISO strings and Dates, and spells units out in long form", () => {
    expect(timeAgo(new Date(NOW - 2 * HOUR).toISOString(), NOW)).toBe("2h ago");
    expect(timeAgo(new Date(NOW - MINUTE), NOW, "long")).toBe("1 minute ago");
    expect(timeAgo(NOW - 2 * HOUR, NOW, "long")).toBe("2 hours ago");
  });

  it("treats future times as just now and rejects missing or bad dates", () => {
    expect(timeAgo(NOW + HOUR, NOW)).toBe("just now");
    expect(timeAgo(null, NOW)).toBeNull();
    expect(timeAgo("", NOW)).toBeNull();
    expect(timeAgo("not a date", NOW)).toBeNull();
  });
});

describe("labels", () => {
  it("joins title and artist", () => {
    expect(trackLine(track())).toBe("Teardrop — Massive Attack");
    expect(trackLine(track({ artist: "" }))).toBe("Teardrop");
  });

  it("words the pill for playing vs last played", () => {
    expect(pillVerb(track())).toBe("Listening to");
    expect(pillVerb(track({ isPlaying: false }))).toBe("Last played");
    expect(pillLine(track())).toBe("Listening to Teardrop — Massive Attack");
    expect(pillLine(track({ isPlaying: false }))).toBe("Last played Teardrop — Massive Attack");
  });

  it("labels the card 'Now playing' or 'Last played · 2h ago'", () => {
    expect(cardLabel(track(), NOW)).toBe("Now playing");
    const played = new Date(NOW - 2 * HOUR).toISOString();
    expect(cardLabel(track({ isPlaying: false, playedAt: played }), NOW)).toBe("Last played · 2h ago");
    expect(cardLabel(track({ isPlaying: false, playedAt: null }), NOW)).toBe("Last played");
  });

  it("gives screen readers a full sentence", () => {
    expect(accessibleLabel(track(), NOW)).toBe("Listening to Teardrop by Massive Attack on Spotify");
    const played = new Date(NOW - 2 * HOUR).toISOString();
    expect(accessibleLabel(track({ isPlaying: false, playedAt: played }), NOW)).toBe(
      "Last played on Spotify, 2 hours ago: Teardrop by Massive Attack",
    );
    expect(accessibleLabel(track({ isPlaying: false, artist: "" }), NOW)).toBe("Last played on Spotify: Teardrop");
  });

  it("describes the cover by album, or by title without one", () => {
    expect(albumAlt(track())).toBe("Album art for Mezzanine");
    expect(albumAlt(track({ album: "" }))).toBe("Album art for Teardrop");
  });
});

describe("toNowPlaying", () => {
  const body = {
    configured: true,
    connected: true,
    track: { ...track(), progressMs: 400_000 },
  };

  it("keeps a well-formed response and clamps progress to the duration", () => {
    const parsed = toNowPlaying(body);
    expect(parsed?.track?.title).toBe("Teardrop");
    expect(parsed?.track?.progressMs).toBe(330_000);
    expect(hasTrack(parsed)).toBe(true);
  });

  it("shows nothing when Spotify is not configured, not connected or idle", () => {
    expect(hasTrack(toNowPlaying({ configured: false, connected: false, track: null }))).toBe(false);
    expect(hasTrack(toNowPlaying({ configured: true, connected: false, track: body.track }))).toBe(false);
    expect(hasTrack(toNowPlaying({ configured: true, connected: true, track: null }))).toBe(false);
    expect(toNowPlaying({ configured: true, connected: false, track: body.track })?.track).toBeNull();
    expect(toNowPlaying(null)).toBeNull();
    expect(toNowPlaying("nope")).toBeNull();
  });

  it("drops tracks without a title and unsafe links", () => {
    expect(toNowPlaying({ ...body, track: { ...body.track, title: "  " } })?.track).toBeNull();
    const unsafe = toNowPlaying({ ...body, track: { ...body.track, url: "javascript:alert(1)", albumArt: "http://i.scdn.co/x" } });
    expect(unsafe?.track?.url).toBeNull();
    expect(unsafe?.track?.albumArt).toBeNull();
    expect(httpsUrl("https://open.spotify.com/track/1")).toBe("https://open.spotify.com/track/1");
    expect(httpsUrl("data:text/html,hi")).toBeNull();
  });

  it("normalises odd numbers and dates", () => {
    const odd = toNowPlaying({
      ...body,
      track: { ...body.track, isPlaying: "yes", progressMs: -5, durationMs: Number.NaN, playedAt: "yesterday-ish" },
    });
    expect(odd?.track).toMatchObject({ isPlaying: false, progressMs: 0, durationMs: 0, playedAt: null });
  });
});

describe("trackToShow", () => {
  const connected = { configured: true, connected: true };

  it("shows the track from the answer", () => {
    const next = track({ title: "New" });
    expect(trackToShow(track({ title: "Old" }), { ...connected, track: next })).toBe(next);
    expect(trackToShow(null, { ...connected, track: next })).toBe(next);
  });

  it("keeps the track on screen, as last played, when a connected answer has none", () => {
    expect(trackToShow(track({ title: "Old" }), { ...connected, track: null })).toEqual(track({ title: "Old", isPlaying: false }));
    const paused = track({ isPlaying: false });
    expect(trackToShow(paused, { ...connected, track: null })).toBe(paused);
  });

  it("clears it when Spotify is disconnected or not set up, or nothing was ever shown", () => {
    expect(trackToShow(track(), { configured: true, connected: false, track: null })).toBeNull();
    expect(trackToShow(track(), { configured: false, connected: false, track: null })).toBeNull();
    expect(trackToShow(null, { ...connected, track: null })).toBeNull();
  });
});

describe("spotifyNotice", () => {
  it("maps the OAuth callback parameter to a one-time notice", () => {
    expect(spotifyNotice("connected")).toMatchObject({ key: "connected", tone: "success" });
    expect(spotifyNotice("cancelled")).toMatchObject({ key: "cancelled", tone: "info" });
    expect(spotifyNotice("error")).toMatchObject({ key: "error", tone: "error" });
    expect(spotifyNotice(["not-configured", "error"])).toMatchObject({ key: "not-configured", tone: "warning" });
  });

  it("ignores anything else", () => {
    expect(spotifyNotice(undefined)).toBeNull();
    expect(spotifyNotice("")).toBeNull();
    expect(spotifyNotice("<script>")).toBeNull();
  });
});

describe("social settings", () => {
  it("shows the Spotify widget by default and keeps an explicit choice", () => {
    expect(socialSchema.parse({}).showSpotify).toBe(true);
    expect(socialSchema.parse({ showSpotify: false }).showSpotify).toBe(false);
    expect(socialSchema.safeParse({ showSpotify: "no" }).success).toBe(false);
  });
});
