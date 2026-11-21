import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildAuthorizeUrl,
  getNowPlaying,
  normaliseCurrentlyPlaying,
  normaliseRecentlyPlayed,
  pickImage,
  SPOTIFY_SCOPES,
  spotifyConfigured,
  spotifyRedirectUri,
} from "@/lib/spotify";

// Dummy values only; no real Spotify credentials are needed for these tests.
const CLIENT_ID = "test-client-id";
const CLIENT_SECRET = "test-client-secret-not-real";

const ALBUM_IMAGES = [
  { url: "https://i.scdn.co/image/ab67616d0000b273aaaa", width: 640, height: 640 },
  { url: "https://i.scdn.co/image/ab67616d00001e02bbbb", width: 300, height: 300 },
  { url: "https://i.scdn.co/image/ab67616d00004851cccc", width: 64, height: 64 },
];

const TRACK = {
  type: "track",
  id: "4uLU6hMCjMI75M1A2tKUQC",
  name: "Never Gonna Give You Up",
  uri: "spotify:track:4uLU6hMCjMI75M1A2tKUQC",
  duration_ms: 213573,
  is_local: false,
  external_urls: { spotify: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" },
  artists: [
    { name: "Rick Astley", type: "artist", external_urls: { spotify: "https://open.spotify.com/artist/0gxyHStUsqpMadRV0Di1Qt" } },
    { name: "Guest Artist", type: "artist" },
  ],
  album: { name: "Whenever You Need Somebody", album_type: "album", images: ALBUM_IMAGES },
};

const CURRENTLY_PLAYING_TRACK = {
  timestamp: 1763600000000,
  context: { type: "playlist", uri: "spotify:playlist:37i9dQZF1DXcBWIGoYBM5M" },
  progress_ms: 61234,
  item: TRACK,
  currently_playing_type: "track",
  actions: { disallows: { resuming: true } },
  is_playing: true,
};

const EPISODE = {
  type: "episode",
  id: "512ojhOuo1ktJprKbVcKyQ",
  name: "Episode 42: Shipping on Fridays",
  uri: "spotify:episode:512ojhOuo1ktJprKbVcKyQ",
  duration_ms: 3_600_000,
  external_urls: { spotify: "https://open.spotify.com/episode/512ojhOuo1ktJprKbVcKyQ" },
  images: [
    { url: "https://i.scdn.co/image/ep640", width: 640, height: 640 },
    { url: "https://i.scdn.co/image/ep300", width: 300, height: 300 },
    { url: "https://i.scdn.co/image/ep64", width: 64, height: 64 },
  ],
  show: {
    name: "The Dev Show",
    publisher: "Dev Media",
    images: [{ url: "https://i.scdn.co/image/show640", width: 640, height: 640 }],
  },
};

const RECENTLY_PLAYED = {
  items: [
    {
      track: TRACK,
      played_at: "2026-11-19T21:15:30.123Z",
      context: null,
    },
  ],
  next: "https://api.spotify.com/v1/me/player/recently-played?before=1763586930123&limit=1",
  cursors: { after: "1763586930123", before: "1763586930123" },
  limit: 1,
};

const LOCAL_FILE = {
  type: "track",
  name: "Demo Take 3",
  uri: "spotify:local:My+Band:Garage+Tapes:Demo+Take+3:187",
  duration_ms: 187000,
  is_local: true,
  external_urls: {},
  artists: [{ name: "My Band", type: "artist", external_urls: {} }],
  album: { name: "Garage Tapes", images: [] },
};

describe("normaliseCurrentlyPlaying", () => {
  it("normalises a playing track and picks the ~300px cover", () => {
    expect(normaliseCurrentlyPlaying(CURRENTLY_PLAYING_TRACK)).toEqual({
      isPlaying: true,
      title: "Never Gonna Give You Up",
      artist: "Rick Astley, Guest Artist",
      album: "Whenever You Need Somebody",
      albumArt: "https://i.scdn.co/image/ab67616d00001e02bbbb",
      url: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
      progressMs: 61234,
      durationMs: 213573,
      playedAt: null,
    });
  });

  it("normalises a playing podcast episode, using the show as the artist", () => {
    const track = normaliseCurrentlyPlaying({
      progress_ms: 120_000,
      is_playing: true,
      currently_playing_type: "episode",
      item: EPISODE,
    });
    expect(track).toEqual({
      isPlaying: true,
      title: "Episode 42: Shipping on Fridays",
      artist: "The Dev Show",
      album: "The Dev Show",
      albumArt: "https://i.scdn.co/image/ep300",
      url: "https://open.spotify.com/episode/512ojhOuo1ktJprKbVcKyQ",
      progressMs: 120_000,
      durationMs: 3_600_000,
      playedAt: null,
    });
  });

  it("uses the show's cover when the episode has none", () => {
    const track = normaliseCurrentlyPlaying({ is_playing: true, currently_playing_type: "episode", item: { ...EPISODE, images: [] } });
    expect(track?.albumArt).toBe("https://i.scdn.co/image/show640");
  });

  it("reports a paused track as not playing and clamps progress to the duration", () => {
    const track = normaliseCurrentlyPlaying({ ...CURRENTLY_PLAYING_TRACK, is_playing: false, progress_ms: 999_999 });
    expect(track?.isPlaying).toBe(false);
    expect(track?.progressMs).toBe(213573);
  });

  it("handles missing images", () => {
    const track = normaliseCurrentlyPlaying({
      ...CURRENTLY_PLAYING_TRACK,
      item: { ...TRACK, album: { name: "No Art" } },
    });
    expect(track?.albumArt).toBeNull();
    expect(track?.album).toBe("No Art");
  });

  it("links a local file (no Spotify URL) to a search", () => {
    const track = normaliseCurrentlyPlaying({ is_playing: true, progress_ms: 5000, currently_playing_type: "track", item: LOCAL_FILE });
    expect(track).toMatchObject({
      title: "Demo Take 3",
      artist: "My Band",
      album: "Garage Tapes",
      albumArt: null,
      url: "https://open.spotify.com/search/Demo%20Take%203%20My%20Band",
      durationMs: 187000,
    });
  });

  it("builds the link from the URI when external_urls is missing", () => {
    const track = normaliseCurrentlyPlaying({ ...CURRENTLY_PLAYING_TRACK, item: { ...TRACK, external_urls: undefined } });
    expect(track?.url).toBe("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC");
  });

  it("never passes through non-Spotify or non-https links and images", () => {
    const track = normaliseCurrentlyPlaying({
      ...CURRENTLY_PLAYING_TRACK,
      item: {
        ...TRACK,
        uri: "spotify:local:x",
        external_urls: { spotify: "javascript:alert(1)" },
        album: { name: "A", images: [{ url: "http://i.scdn.co/image/insecure", width: 300 }] },
      },
    });
    expect(track?.url.startsWith("https://open.spotify.com/search/")).toBe(true);
    expect(track?.albumArt).toBeNull();
  });

  it("returns null for ads, empty items and junk", () => {
    expect(normaliseCurrentlyPlaying({ is_playing: true, currently_playing_type: "ad", item: null })).toBeNull();
    expect(normaliseCurrentlyPlaying({ is_playing: true, currently_playing_type: "track", item: null })).toBeNull();
    expect(normaliseCurrentlyPlaying({ is_playing: true, item: { name: "" } })).toBeNull();
    expect(normaliseCurrentlyPlaying(null)).toBeNull();
    expect(normaliseCurrentlyPlaying("nope")).toBeNull();
    expect(normaliseCurrentlyPlaying([])).toBeNull();
  });
});

describe("normaliseRecentlyPlayed", () => {
  it("returns the last played track, not playing, with playedAt", () => {
    expect(normaliseRecentlyPlayed(RECENTLY_PLAYED)).toEqual({
      isPlaying: false,
      title: "Never Gonna Give You Up",
      artist: "Rick Astley, Guest Artist",
      album: "Whenever You Need Somebody",
      albumArt: "https://i.scdn.co/image/ab67616d00001e02bbbb",
      url: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
      progressMs: 0,
      durationMs: 213573,
      playedAt: "2026-11-19T21:15:30.123Z",
    });
  });

  it("handles a local file, missing images and a bad timestamp", () => {
    const track = normaliseRecentlyPlayed({ items: [{ track: LOCAL_FILE, played_at: "yesterday-ish" }] });
    expect(track).toMatchObject({ title: "Demo Take 3", albumArt: null, playedAt: null, isPlaying: false });
    expect(track?.url).toContain("https://open.spotify.com/search/");
  });

  it("returns null when there is no history", () => {
    expect(normaliseRecentlyPlayed({ items: [] })).toBeNull();
    expect(normaliseRecentlyPlayed({})).toBeNull();
    expect(normaliseRecentlyPlayed(null)).toBeNull();
  });
});

describe("pickImage", () => {
  it("prefers the smallest image at least 300px wide", () => {
    expect(pickImage(ALBUM_IMAGES)).toBe("https://i.scdn.co/image/ab67616d00001e02bbbb");
    expect(pickImage([ALBUM_IMAGES[0], ALBUM_IMAGES[2]])).toBe("https://i.scdn.co/image/ab67616d0000b273aaaa");
  });

  it("falls back to the largest when all are small, and to the second entry when unsized", () => {
    expect(pickImage([ALBUM_IMAGES[2]])).toBe("https://i.scdn.co/image/ab67616d00004851cccc");
    const unsized = ALBUM_IMAGES.map(({ url }) => ({ url, width: null, height: null }));
    expect(pickImage(unsized)).toBe("https://i.scdn.co/image/ab67616d00001e02bbbb");
    expect(pickImage([unsized[0]])).toBe("https://i.scdn.co/image/ab67616d0000b273aaaa");
  });

  it("returns null for nothing usable", () => {
    expect(pickImage(undefined)).toBeNull();
    expect(pickImage([])).toBeNull();
    expect(pickImage([{ url: "not a url" }])).toBeNull();
  });
});

describe("configuration and authorize URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is not configured unless both the client ID and secret are set", () => {
    vi.stubEnv("SPOTIFY_CLIENT_ID", "");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "");
    expect(spotifyConfigured()).toBe(false);
    vi.stubEnv("SPOTIFY_CLIENT_ID", CLIENT_ID);
    expect(spotifyConfigured()).toBe(false);
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", CLIENT_SECRET);
    expect(spotifyConfigured()).toBe(true);
  });

  it("derives the redirect URI from NEXT_PUBLIC_SITE_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://127.0.0.1:3000/");
    expect(spotifyRedirectUri()).toBe("http://127.0.0.1:3000/api/spotify/callback");
  });

  it("builds the consent URL with client_id, scopes, redirect_uri and state", () => {
    vi.stubEnv("SPOTIFY_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", CLIENT_SECRET);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://breezesk.vercel.app");
    const url = new URL(buildAuthorizeUrl("random-state-123"));
    expect(url.origin + url.pathname).toBe("https://accounts.spotify.com/authorize");
    expect(url.searchParams.get("client_id")).toBe(CLIENT_ID);
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe("https://breezesk.vercel.app/api/spotify/callback");
    expect(url.searchParams.get("state")).toBe("random-state-123");
    expect(url.searchParams.get("show_dialog")).toBe("true");
    expect(url.searchParams.get("scope")?.split(" ")).toEqual([
      "user-read-currently-playing",
      "user-read-recently-played",
      "user-read-playback-state",
    ]);
    expect(SPOTIFY_SCOPES).toHaveLength(3);
    expect(url.toString()).not.toContain(CLIENT_SECRET);
  });

  it("refuses to build a consent URL when not configured", () => {
    vi.stubEnv("SPOTIFY_CLIENT_ID", "");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "");
    expect(() => buildAuthorizeUrl("state")).toThrow();
  });
});

const dialect = new PgDialect();
/** The values a drizzle condition compares against (e.g. the keys in `key = …` or `key in (…)`). */
const paramsOf = (condition: SQL) => dialect.sqlToQuery(condition).params.map(String);

/** A stand-in for the `app_secrets` key/value table, enough for lib/spotify.ts. */
function memoryDb() {
  const rows = new Map<string, string>();
  const state = { rows, reads: 0, writes: 0, failWrites: false };
  const db = {
    select: () => ({
      from: () => ({
        where: (condition: SQL) => {
          state.reads += 1;
          const keys = paramsOf(condition);
          const found = [...rows].filter(([key]) => keys.includes(key)).map(([key, value]) => ({ key, value }));
          return Object.assign(Promise.resolve(found), { limit: async (n: number) => found.slice(0, n) });
        },
      }),
    }),
    insert: () => ({
      values: (values: { key: string; value: string } | { key: string; value: string }[]) => ({
        onConflictDoUpdate: async () => {
          state.writes += 1;
          if (state.failWrites) throw new Error("database unavailable");
          for (const row of [values].flat()) rows.set(row.key, row.value);
          return [];
        },
      }),
    }),
    delete: () => ({
      where: async (condition: SQL) => {
        for (const key of paramsOf(condition)) rows.delete(key);
        return [];
      },
    }),
  };
  return { state, db };
}

describe("getNowPlaying", () => {
  const fetchMock = vi.fn<typeof fetch>();
  let memory = memoryDb();

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    memory = memoryDb();
    vi.doMock("@/db", async () => ({ db: () => memory.db, schema: await vi.importActual("@/db/schema") }));
  });

  afterEach(() => {
    vi.doUnmock("@/db");
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** A fresh module instance (empty token cache) for each test. */
  async function load() {
    return (await import("@/lib/spotify")).getNowPlaying;
  }

  function configure() {
    vi.stubEnv("SPOTIFY_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", CLIENT_SECRET);
    // The env override keeps the refresh token out of the (in-memory) database.
    vi.stubEnv("SPOTIFY_REFRESH_TOKEN", "test-refresh-token");
  }

  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

  it("returns not configured without touching the network when env is missing", async () => {
    vi.stubEnv("SPOTIFY_CLIENT_ID", "");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "");
    expect(await getNowPlaying()).toEqual({ configured: false, connected: false, track: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refreshes the access token once, then falls back to recently played on 204", async () => {
    configure();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === "https://accounts.spotify.com/api/token") return json({ access_token: "access-1", token_type: "Bearer", expires_in: 3600 });
      if (url.includes("/me/player/currently-playing")) return new Response(null, { status: 204 });
      if (url.includes("/me/player/recently-played")) return json(RECENTLY_PLAYED);
      throw new Error(`unexpected ${url}`);
    });
    const nowPlaying = await load();

    const first = await nowPlaying();
    expect(first.configured).toBe(true);
    expect(first.connected).toBe(true);
    expect(first.track).toMatchObject({ isPlaying: false, title: "Never Gonna Give You Up", playedAt: "2026-11-19T21:15:30.123Z" });

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0];
    expect(String(tokenUrl)).toBe("https://accounts.spotify.com/api/token");
    expect(tokenInit?.method).toBe("POST");
    const headers = new Headers(tokenInit?.headers);
    expect(headers.get("authorization")).toBe(`Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`);
    expect(headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    expect(Object.fromEntries(new URLSearchParams(String(tokenInit?.body)))).toEqual({
      grant_type: "refresh_token",
      refresh_token: "test-refresh-token",
    });
    expect(String(fetchMock.mock.calls[1][0])).toBe("https://api.spotify.com/v1/me/player/currently-playing?additional_types=episode");
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get("authorization")).toBe("Bearer access-1");
    expect(String(fetchMock.mock.calls[2][0])).toBe("https://api.spotify.com/v1/me/player/recently-played?limit=1");

    // The access token is cached: the second call goes straight to the API.
    await nowPlaying();
    const tokenCalls = fetchMock.mock.calls.filter(([u]) => String(u).startsWith("https://accounts.spotify.com"));
    expect(tokenCalls).toHaveLength(1);
  });

  it("returns the playing track without asking for history", async () => {
    configure();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (url.includes("currently-playing")) return json(CURRENTLY_PLAYING_TRACK);
      throw new Error(`unexpected ${url}`);
    });
    const result = await (await load())();
    expect(result.track).toMatchObject({ isPlaying: true, progressMs: 61234 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Nothing secret leaks into the public payload.
    const body = JSON.stringify(result);
    for (const secret of [CLIENT_SECRET, "test-refresh-token", "access-1"]) expect(body).not.toContain(secret);
  });

  it("shares one request between callers and answers from memory for a moment", async () => {
    configure();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (url.includes("currently-playing")) return json(CURRENTLY_PLAYING_TRACK);
      throw new Error(`unexpected ${url}`);
    });
    let now = 1_800_000_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const nowPlaying = await load();

    // Two visitors at once: one token request, one API call.
    const [first, twin] = await Promise.all([nowPlaying(), nowPlaying()]);
    expect(twin).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // A second later: from memory, with the playing track's progress moved on.
    now += 1_000;
    const later = await nowPlaying();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(later.track?.progressMs).toBe((first.track?.progressMs ?? 0) + 1_000);

    // Past the memory window: asks Spotify again (the access token is still cached).
    now += 2_000;
    await nowPlaying();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("marks Spotify disconnected when the refresh token is revoked", async () => {
    configure();
    fetchMock.mockImplementation(async () => json({ error: "invalid_grant", error_description: "Refresh token revoked" }, 400));
    const nowPlaying = await load();
    expect(await nowPlaying()).toEqual({ configured: true, connected: false, track: null });
    // The rejected token is not retried.
    fetchMock.mockClear();
    expect(await nowPlaying()).toEqual({ configured: true, connected: false, track: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns no track on 429 when none was ever seen, and backs off for Retry-After", async () => {
    configure();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      return json({ error: { status: 429, message: "API rate limit exceeded" } }, 429, { "retry-after": "120" });
    });
    const nowPlaying = await load();
    expect(await nowPlaying()).toEqual({ configured: true, connected: true, track: null });
    fetchMock.mockClear();
    expect(await nowPlaying()).toEqual({ configured: true, connected: true, track: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps showing the last track, as not playing, while Spotify is rate limiting", async () => {
    configure();
    let limited = false;
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (limited) return json({ error: { status: 429, message: "API rate limit exceeded" } }, 429, { "retry-after": "60" });
      if (url.includes("/me/player/currently-playing")) return new Response(null, { status: 204 });
      return json(RECENTLY_PLAYED);
    });
    vi.useFakeTimers();
    try {
      const nowPlaying = await load();
      const first = await nowPlaying();
      expect(first.track?.title).toBeTruthy();
      limited = true;
      await vi.advanceTimersByTimeAsync(11_000);
      const during = await nowPlaying();
      expect(during.connected).toBe(true);
      expect(during.track?.title).toBe(first.track?.title);
      expect(during.track?.isPlaying).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("checks less often when nothing is playing", async () => {
    configure();
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (url.includes("/me/player/currently-playing")) return new Response(null, { status: 204 });
      return json(RECENTLY_PLAYED);
    });
    vi.useFakeTimers();
    try {
      const nowPlaying = await load();
      await nowPlaying();
      const apiCalls = () => fetchMock.mock.calls.filter(([u]) => String(u).startsWith("https://api.spotify.com")).length;
      expect(apiCalls()).toBe(2);
      await vi.advanceTimersByTimeAsync(5_000);
      await nowPlaying();
      expect(apiCalls()).toBe(2);
      await vi.advanceTimersByTimeAsync(6_000);
      await nowPlaying();
      expect(apiCalls()).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns no track on network errors", async () => {
    configure();
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await (await load())()).toEqual({ configured: true, connected: true, track: null });
  });

  const LIMITED = () => json({ error: { status: 429, message: "API rate limit exceeded" } }, 429, { "retry-after": "600" });
  const SAVED = '{"title":"Saved Song","artist":"Saved Artist","album":"Saved Album","albumArt":"https://i.scdn.co/image/saved","url":"https://open.spotify.com/track/saved","durationMs":200000,"playedAt":"2026-11-20T08:00:00.000Z","isPlaying":false,"progressMs":0}';

  it("a server that has just started shows the saved last track while Spotify is rate limiting", async () => {
    configure();
    let limited = false;
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (limited) return LIMITED();
      if (url.includes("/me/player/currently-playing")) return new Response(null, { status: 204 });
      return json(RECENTLY_PLAYED);
    });
    vi.useFakeTimers();
    try {
      // One server sees the track and saves it, once.
      const first = await (await load())();
      expect(memory.state.writes).toBe(1);
      expect(JSON.parse(memory.state.rows.get("spotify_last_track") ?? "null")).toMatchObject({
        title: "Never Gonna Give You Up",
        isPlaying: false,
        playedAt: "2026-11-19T21:15:30.123Z",
      });

      // Another one starts while Spotify is refusing requests.
      limited = true;
      vi.resetModules();
      const nowPlaying = await load();
      const during = await nowPlaying();
      expect(during).toEqual({ configured: true, connected: true, track: { ...first.track, isPlaying: false, progressMs: 0 } });

      // It waits out Retry-After without asking Spotify, or the database, again.
      fetchMock.mockClear();
      const reads = memory.state.reads;
      await vi.advanceTimersByTimeAsync(11_000);
      expect((await nowPlaying()).track?.title).toBe("Never Gonna Give You Up");
      expect(fetchMock).not.toHaveBeenCalled();
      expect(memory.state.reads).toBe(reads);
    } finally {
      vi.useRealTimers();
    }
  });

  it("saves a track when it changes, not on every check", async () => {
    configure();
    let body: unknown = CURRENTLY_PLAYING_TRACK;
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (url.includes("currently-playing")) return json(body);
      return json(RECENTLY_PLAYED);
    });
    vi.useFakeTimers();
    try {
      const nowPlaying = await load();
      await nowPlaying();
      // The same song playing on: its progress changes, the saved copy does not.
      body = { ...CURRENTLY_PLAYING_TRACK, progress_ms: 90_000 };
      await vi.advanceTimersByTimeAsync(3_000);
      expect((await nowPlaying()).track?.progressMs).toBe(90_000);
      expect(memory.state.writes).toBe(1);

      // A new one starts: saved, as last played.
      body = { ...CURRENTLY_PLAYING_TRACK, item: EPISODE, currently_playing_type: "episode" };
      await vi.advanceTimersByTimeAsync(3_000);
      await nowPlaying();
      expect(memory.state.writes).toBe(2);
      expect(JSON.parse(memory.state.rows.get("spotify_last_track") ?? "null")).toMatchObject({
        title: EPISODE.name,
        isPlaying: false,
        progressMs: 0,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("still answers when the track cannot be saved, and tries to save it again", async () => {
    configure();
    memory.state.failWrites = true;
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      return json(CURRENTLY_PLAYING_TRACK);
    });
    vi.useFakeTimers();
    try {
      const nowPlaying = await load();
      expect((await nowPlaying()).track?.isPlaying).toBe(true);
      memory.state.failWrites = false;
      await vi.advanceTimersByTimeAsync(3_000);
      await nowPlaying();
      expect(memory.state.writes).toBe(2);
      expect(memory.state.rows.has("spotify_last_track")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back to the saved track when Spotify has no history to give", async () => {
    configure();
    memory.state.rows.set("spotify_last_track", SAVED);
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (url.includes("currently-playing")) return new Response(null, { status: 204 });
      return json({ items: [] });
    });
    expect((await (await load())()).track).toEqual({
      isPlaying: false,
      title: "Saved Song",
      artist: "Saved Artist",
      album: "Saved Album",
      albumArt: "https://i.scdn.co/image/saved",
      url: "https://open.spotify.com/track/saved",
      progressMs: 0,
      durationMs: 200000,
      playedAt: "2026-11-20T08:00:00.000Z",
    });
  });

  it("does not show a saved track with an unsafe link", async () => {
    configure();
    memory.state.rows.set("spotify_last_track", JSON.stringify({ ...JSON.parse(SAVED), url: "javascript:alert(1)" }));
    fetchMock.mockImplementation(async () => LIMITED());
    expect((await (await load())()).track).toBeNull();

    vi.resetModules();
    memory.state.rows.set("spotify_last_track", JSON.stringify({ ...JSON.parse(SAVED), albumArt: "http://example.com/a.jpg" }));
    expect((await (await load())()).track).toMatchObject({ title: "Saved Song", albumArt: null });
  });

  it("Disconnect also forgets the saved track", async () => {
    memory.state.rows.set("spotify_last_track", SAVED);
    memory.state.rows.set("spotify_refresh_token", "stored-token");
    const { disconnectSpotify } = await import("@/lib/spotify");
    await disconnectSpotify();
    expect([...memory.state.rows.keys()]).toEqual([]);
  });
});

describe("stored refresh token cache", () => {
  const fetchMock = vi.fn<typeof fetch>();
  /** Each SELECT of the stored token waits on the next queued answer. */
  let reads: { resolve: (rows: { value: string }[]) => void }[] = [];

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    reads = [];
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: () => new Promise<{ value: string }[]>((resolve) => reads.push({ resolve })),
          }),
        }),
      }),
      insert: () => ({ values: () => ({ onConflictDoUpdate: async () => [] }) }),
      delete: () => ({ where: async () => [] }),
    };
    vi.doMock("@/db", async () => ({ db: () => fakeDb, schema: await vi.importActual("@/db/schema") }));
    vi.stubEnv("SPOTIFY_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", CLIENT_SECRET);
    vi.stubEnv("SPOTIFY_REFRESH_TOKEN", "");
  });

  afterEach(() => {
    vi.doUnmock("@/db");
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

  it("does not remember a token read that was in flight during Disconnect", async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://accounts.spotify.com")) return json({ access_token: "access-1", expires_in: 3600 });
      if (url.includes("currently-playing")) return json(CURRENTLY_PLAYING_TRACK);
      throw new Error(`unexpected ${url}`);
    });
    let now = 1_800_000_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const { getNowPlaying: nowPlaying, disconnectSpotify } = await import("@/lib/spotify");

    // A poll starts reading the stored token…
    const poll = nowPlaying();
    await vi.waitFor(() => expect(reads).toHaveLength(1));
    // …the owner disconnects while it is in flight…
    await disconnectSpotify();
    // …and the read comes back with the row as it was before the delete.
    reads[0].resolve([{ value: "old-refresh-token" }]);
    expect((await poll).connected).toBe(true);

    // The next poll asks the database again and sees the disconnect.
    now += 5_000;
    const next = nowPlaying();
    await vi.waitFor(() => expect(reads).toHaveLength(2));
    reads[1].resolve([]);
    expect(await next).toEqual({ configured: true, connected: false, track: null });
  });
});
