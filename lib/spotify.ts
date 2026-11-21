import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { siteUrl } from "./env";

/**
 * Spotify "now playing" for the public site (server side only).
 *
 *  - The app's credentials come from SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET.
 *    Without both, the feature is "not configured" and everything returns
 *    empty results quietly.
 *  - The owner connects their account once from the CMS
 *    (/api/spotify/connect → Spotify → /api/spotify/callback). The long-lived
 *    refresh token is stored in `app_secrets` under `spotify_refresh_token`,
 *    the account's display name and profile URL under `spotify_account`.
 *    SPOTIFY_REFRESH_TOKEN, when set, overrides the stored token.
 *  - Access tokens (valid ~1 hour) are kept in module memory only, keyed by
 *    the refresh token they came from, and refreshed ~60s before expiry.
 *  - The last track shown is also saved under `spotify_last_track` (written
 *    only when the track changes), so a server instance that has just
 *    started, or that Spotify is rate limiting, still shows "Last played".
 *
 * Nothing here ever returns a token or the client secret to callers.
 */

const ACCOUNTS_URL = "https://accounts.spotify.com";
const API_URL = "https://api.spotify.com/v1";
const REQUEST_TIMEOUT_MS = 6000;
const EXPIRY_MARGIN_MS = 60_000;
const MAX_RATE_LIMIT_WAIT_S = 3600;

export const SPOTIFY_SCOPES = [
  "user-read-currently-playing",
  "user-read-recently-played",
  "user-read-playback-state",
] as const;

export const SPOTIFY_REFRESH_TOKEN_KEY = "spotify_refresh_token";
export const SPOTIFY_ACCOUNT_KEY = "spotify_account";
/** Public data, not a secret: the track the widget falls back to (see `lastKnown`). */
export const SPOTIFY_LAST_TRACK_KEY = "spotify_last_track";

export type SpotifyAccount = { displayName: string; url: string };

export type SpotifyTrack = {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  albumArt: string | null;
  url: string;
  progressMs: number;
  durationMs: number;
  playedAt: string | null;
};

export type NowPlaying = { configured: boolean; connected: boolean; track: SpotifyTrack | null };

export type SpotifyStatus = {
  configured: boolean;
  connected: boolean;
  account: SpotifyAccount | null;
  redirectUri: string;
};

export class SpotifyError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 0) {
    super(`Spotify request failed: ${code}`);
    this.name = "SpotifyError";
    this.code = code;
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

function clientCredentials(): { id: string; secret: string } | null {
  const id = process.env.SPOTIFY_CLIENT_ID?.trim();
  const secret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}

function requireCredentials(): { id: string; secret: string } {
  const credentials = clientCredentials();
  if (!credentials) throw new SpotifyError("not_configured");
  return credentials;
}

/** True when both SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are set. */
export function spotifyConfigured(): boolean {
  return clientCredentials() !== null;
}

/** The OAuth redirect URI; it must be registered in the Spotify app exactly as written. */
export function spotifyRedirectUri(): string {
  return `${siteUrl()}/api/spotify/callback`;
}

// ---------------------------------------------------------------------------
// Stored token and account (app_secrets)
// ---------------------------------------------------------------------------

type RefreshSource = { token: string; from: "env" | "database" };

async function readStored(): Promise<Map<string, string>> {
  const rows = await db()
    .select({ key: schema.appSecrets.key, value: schema.appSecrets.value })
    .from(schema.appSecrets)
    .where(inArray(schema.appSecrets.key, [SPOTIFY_REFRESH_TOKEN_KEY, SPOTIFY_ACCOUNT_KEY]));
  return new Map(rows.map((r) => [r.key, r.value]));
}

/**
 * The stored refresh token is re-read at most once a minute per instance, so
 * the public widget's frequent polls do not keep the database awake.
 * "Not connected" is re-checked sooner, so a fresh Connect shows up quickly.
 * Connect, Disconnect, rotation and revocation reset it on the instance that
 * handled them; other instances catch up within the TTL.
 */
const TOKEN_SOURCE_TTL_MS = 60_000;
const NO_TOKEN_TTL_MS = 10_000;
let cachedSource: { value: RefreshSource | null; until: number } | null = null;
/**
 * Counts changes to the stored token made by this instance. A read that was
 * already in flight when one happened may have seen the old row, so its
 * answer is used once but not remembered (otherwise a Disconnect could keep
 * showing the old account for a minute, or a Connect look disconnected).
 */
let sourceGeneration = 0;

function setCachedSource(next: { value: RefreshSource | null; until: number } | null) {
  sourceGeneration += 1;
  cachedSource = next;
}

async function refreshTokenSource(): Promise<RefreshSource | null> {
  const fromEnv = process.env.SPOTIFY_REFRESH_TOKEN?.trim();
  if (fromEnv) return { token: fromEnv, from: "env" };
  if (cachedSource && cachedSource.until > Date.now()) return cachedSource.value;
  const generation = sourceGeneration;
  const [row] = await db()
    .select({ value: schema.appSecrets.value })
    .from(schema.appSecrets)
    .where(eq(schema.appSecrets.key, SPOTIFY_REFRESH_TOKEN_KEY))
    .limit(1);
  const value: RefreshSource | null = row?.value ? { token: row.value, from: "database" } : null;
  if (generation === sourceGeneration) {
    cachedSource = { value, until: Date.now() + (value ? TOKEN_SOURCE_TTL_MS : NO_TOKEN_TTL_MS) };
  }
  return value;
}

function parseAccount(raw: string | undefined): SpotifyAccount | null {
  if (!raw) return null;
  try {
    const value = obj(JSON.parse(raw));
    const displayName = str(value?.displayName);
    const url = spotifyLink(value?.url);
    return displayName && url ? { displayName, url } : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

type TokenResponse = { accessToken: string; expiresIn: number; refreshToken: string | null };

/** In-memory access token, tied to the refresh token it was issued for. */
let cachedAccess: { refreshToken: string; accessToken: string; expiresAt: number } | null = null;
let pendingRefresh: { refreshToken: string; promise: Promise<string> } | null = null;
/** A refresh token Spotify rejected (invalid_grant); not retried by this instance. */
let revokedToken: string | null = null;
/** Set from a 429's Retry-After; no API calls until then. */
let rateLimitedUntil = 0;

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const { id, secret } = requireCredentials();
  const res = await fetch(`${ACCOUNTS_URL}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params).toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const json = obj(await readJson(res));
  if (!res.ok) throw new SpotifyError(str(json?.error) ?? `http_${res.status}`, res.status);
  const accessToken = str(json?.access_token);
  if (!accessToken) throw new SpotifyError("bad_token_response", res.status);
  const expiresIn = typeof json?.expires_in === "number" && json.expires_in > 0 ? json.expires_in : 3600;
  return { accessToken, expiresIn, refreshToken: str(json?.refresh_token) };
}

async function apiGet(path: string, accessToken: string): Promise<{ status: number; json: unknown }> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get("retry-after"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, MAX_RATE_LIMIT_WAIT_S) : 30;
    rateLimitedUntil = Date.now() + wait * 1000;
    throw new SpotifyError("rate_limited", 429);
  }
  if (res.status === 401) {
    // Expired or revoked access token: drop it so the next request refreshes.
    if (cachedAccess?.accessToken === accessToken) cachedAccess = null;
    throw new SpotifyError("unauthorized", 401);
  }
  if (res.status === 204) return { status: 204, json: null };
  if (!res.ok) throw new SpotifyError(`http_${res.status}`, res.status);
  return { status: res.status, json: await readJson(res) };
}

async function accessTokenFor(source: RefreshSource): Promise<string> {
  if (cachedAccess && cachedAccess.refreshToken === source.token && cachedAccess.expiresAt - EXPIRY_MARGIN_MS > Date.now()) {
    return cachedAccess.accessToken;
  }
  if (pendingRefresh?.refreshToken === source.token) return pendingRefresh.promise;

  const promise = (async () => {
    const token = await tokenRequest({ grant_type: "refresh_token", refresh_token: source.token });
    let refreshToken = source.token;
    if (token.refreshToken && token.refreshToken !== source.token && source.from === "database") {
      // Spotify rotated the refresh token. Only replace the one we used, so a
      // reconnect that happened meanwhile is never overwritten.
      await db()
        .update(schema.appSecrets)
        .set({ value: token.refreshToken })
        .where(and(eq(schema.appSecrets.key, SPOTIFY_REFRESH_TOKEN_KEY), eq(schema.appSecrets.value, source.token)));
      refreshToken = token.refreshToken;
      // Re-read on the next call rather than keep offering the old token.
      setCachedSource(null);
    }
    cachedAccess = { refreshToken, accessToken: token.accessToken, expiresAt: Date.now() + token.expiresIn * 1000 };
    return token.accessToken;
  })();

  pendingRefresh = { refreshToken: source.token, promise };
  try {
    return await promise;
  } finally {
    if (pendingRefresh?.promise === promise) pendingRefresh = null;
  }
}

/** The refresh token was revoked (the owner removed access, or it expired): forget it. */
async function forgetRevoked(source: RefreshSource): Promise<void> {
  revokedToken = source.token;
  cachedAccess = null;
  setCachedSource(null);
  if (source.from !== "database") return; // SPOTIFY_REFRESH_TOKEN must be replaced by hand.
  try {
    await db().transaction(async (tx) => {
      const deleted = await tx
        .delete(schema.appSecrets)
        .where(and(eq(schema.appSecrets.key, SPOTIFY_REFRESH_TOKEN_KEY), eq(schema.appSecrets.value, source.token)))
        .returning({ key: schema.appSecrets.key });
      if (deleted.length) await tx.delete(schema.appSecrets).where(eq(schema.appSecrets.key, SPOTIFY_ACCOUNT_KEY));
    });
  } catch (err) {
    warn("could not clear the revoked token", err);
  }
}

function describeError(err: unknown): string {
  if (err instanceof SpotifyError) return err.code;
  if (err instanceof Error) return err.name === "TimeoutError" || err.name === "AbortError" ? "timeout" : err.message.slice(0, 120);
  return "unknown error";
}

function warn(message: string, err?: unknown) {
  console.warn(`[spotify] ${message}${err === undefined ? "" : ` (${describeError(err)})`}`);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Each instance answers from memory for this long (and shares one in-flight
 * request), so a burst of visitors costs a single Spotify call.
 */
const RESULT_TTL_MS = 2_500;
/**
 * When nothing is playing the answer (the last track played) only changes when
 * playback starts, and each check costs two Spotify calls, so it is kept
 * longer. A track that starts playing shows up within this long.
 */
const IDLE_RESULT_TTL_MS = 10_000;
let recentResult: { value: NowPlaying; at: number } | null = null;
let pendingResult: Promise<NowPlaying> | null = null;

/**
 * The last track seen, by this instance or (through the database) any other:
 * shown as "Last played" whenever Spotify has no answer (rate limiting, an
 * outage, an empty history), so the widget never goes blank once a track has
 * been seen.
 */
let lastTrack: SpotifyTrack | null = null;
/** The track as this instance last saved or read it, so an unchanged track is not written again. */
let savedTrackKey: string | null = null;
/** When this instance last looked for a saved track (only while it has none of its own). */
let storedTrackReadAt: number | null = null;
/** Bumped by Connect/Disconnect, so a database read in flight then is not kept. */
let trackGeneration = 0;
const STORED_TRACK_RETRY_MS = 60_000;

/** Identity of a track for saving: progress and "is playing" changes are not worth a write. */
function trackKey(track: SpotifyTrack): string {
  return JSON.stringify([track.url, track.title, track.artist, track.album, track.albumArt, track.playedAt]);
}

function asLastPlayed(track: SpotifyTrack): SpotifyTrack {
  return { ...track, isPlaying: false, progressMs: 0 };
}

/** Keeps the track for later and saves it when it changed. Never throws. */
async function remember(track: SpotifyTrack): Promise<void> {
  lastTrack = track;
  const key = trackKey(track);
  if (key === savedTrackKey) return;
  savedTrackKey = key;
  try {
    await db()
      .insert(schema.appSecrets)
      .values({ key: SPOTIFY_LAST_TRACK_KEY, value: JSON.stringify(asLastPlayed(track)) })
      .onConflictDoUpdate({ target: schema.appSecrets.key, set: { value: sql`excluded.value` } });
  } catch (err) {
    if (savedTrackKey === key) savedTrackKey = null; // Try again on the next answer.
    warn("could not save the last track", err);
  }
}

/** The fallback answer: the last track, as not playing. Reads the saved copy when this instance has none. */
async function lastKnown(): Promise<NowPlaying> {
  if (!lastTrack && (storedTrackReadAt === null || Date.now() - storedTrackReadAt >= STORED_TRACK_RETRY_MS)) {
    storedTrackReadAt = Date.now();
    const generation = trackGeneration;
    try {
      const [row] = await db()
        .select({ value: schema.appSecrets.value })
        .from(schema.appSecrets)
        .where(eq(schema.appSecrets.key, SPOTIFY_LAST_TRACK_KEY))
        .limit(1);
      const stored = parseStoredTrack(row?.value);
      if (stored && !lastTrack && generation === trackGeneration) {
        lastTrack = stored;
        savedTrackKey = trackKey(stored);
      }
    } catch (err) {
      warn("could not read the last track", err);
    }
  }
  return { configured: true, connected: true, track: lastTrack ? asLastPlayed(lastTrack) : null };
}

/** A saved `spotify_last_track` value, checked field by field (it is shown on the public site). */
function parseStoredTrack(raw: string | undefined): SpotifyTrack | null {
  if (!raw) return null;
  let value: Json | null;
  try {
    value = obj(JSON.parse(raw));
  } catch {
    return null;
  }
  const title = str(value?.title);
  const url = spotifyLink(value?.url);
  if (!value || !title || !url) return null;
  return {
    isPlaying: false,
    title,
    artist: str(value.artist) ?? "",
    album: str(value.album) ?? "",
    albumArt: httpsUrl(value.albumArt)?.toString() ?? null,
    url,
    progressMs: 0,
    durationMs: ms(value.durationMs),
    playedAt: isoDate(value.playedAt),
  };
}

/** A remembered result `elapsedMs` later: a playing track's progress moves on with the clock. */
function aged(result: NowPlaying, elapsedMs: number): NowPlaying {
  const track = result.track;
  if (!track?.isPlaying || elapsedMs <= 0) return result;
  const progressMs = track.progressMs + elapsedMs;
  return { ...result, track: { ...track, progressMs: track.durationMs > 0 ? Math.min(track.durationMs, progressMs) : progressMs } };
}

function forgetResult() {
  recentResult = null;
  pendingResult = null;
  lastTrack = null;
  savedTrackKey = null;
  storedTrackReadAt = null;
  trackGeneration += 1;
}

/**
 * What the owner is listening to now, or the last thing they played.
 * Never throws: on any failure it falls back to the last track seen (or null
 * when there has never been one), and a short warning is logged.
 */
export async function getNowPlaying(): Promise<NowPlaying> {
  if (!spotifyConfigured()) return { configured: false, connected: false, track: null };

  const now = Date.now();
  const ttl = recentResult?.value.track?.isPlaying ? RESULT_TTL_MS : IDLE_RESULT_TTL_MS;
  if (recentResult && now - recentResult.at < ttl) return aged(recentResult.value, now - recentResult.at);
  if (pendingResult) return pendingResult;

  const promise = fetchNowPlaying();
  pendingResult = promise;
  try {
    const value = await promise;
    if (pendingResult === promise) recentResult = { value, at: Date.now() };
    return value;
  } finally {
    if (pendingResult === promise) pendingResult = null;
  }
}

async function fetchNowPlaying(): Promise<NowPlaying> {
  let source: RefreshSource | null;
  try {
    source = await refreshTokenSource();
  } catch (err) {
    warn("could not read the stored token", err);
    return { configured: true, connected: false, track: null };
  }
  if (!source || source.token === revokedToken) return { configured: true, connected: false, track: null };
  if (Date.now() < rateLimitedUntil) return lastKnown();

  try {
    const accessToken = await accessTokenFor(source);
    const current = await apiGet("/me/player/currently-playing?additional_types=episode", accessToken);
    // 204 (nothing playing) or a 200 without a usable item (an ad, a private session): show the last track.
    const playing = current.status === 200 ? normaliseCurrentlyPlaying(current.json) : null;
    if (playing) {
      await remember(playing);
      return { configured: true, connected: true, track: playing };
    }
    const recent = await apiGet("/me/player/recently-played?limit=1", accessToken);
    const last = normaliseRecentlyPlayed(recent.json);
    if (!last) return lastKnown();
    await remember(last);
    return { configured: true, connected: true, track: last };
  } catch (err) {
    if (err instanceof SpotifyError && err.code === "invalid_grant") {
      warn(
        source.from === "env"
          ? "SPOTIFY_REFRESH_TOKEN was rejected; replace it or remove it and connect from the CMS"
          : "the stored refresh token was revoked; Spotify is now disconnected",
      );
      await forgetRevoked(source);
      return { configured: true, connected: false, track: null };
    }
    if (err instanceof SpotifyError && err.code === "rate_limited") {
      warn(`Spotify is rate limiting; the next try is in ${Math.max(1, Math.ceil((rateLimitedUntil - Date.now()) / 1000))}s`);
    } else {
      warn("now playing unavailable", err);
    }
    return lastKnown();
  }
}

/**
 * For the CMS settings page. `connected` means a refresh token is available
 * (stored by "Connect", or SPOTIFY_REFRESH_TOKEN), even when the client
 * credentials are missing — so the page can still offer to disconnect.
 */
export async function getSpotifyStatus(): Promise<SpotifyStatus> {
  const stored = await readStored();
  const connected = Boolean(process.env.SPOTIFY_REFRESH_TOKEN?.trim() || stored.get(SPOTIFY_REFRESH_TOKEN_KEY));
  return {
    configured: spotifyConfigured(),
    connected,
    account: connected ? parseAccount(stored.get(SPOTIFY_ACCOUNT_KEY)) : null,
    redirectUri: spotifyRedirectUri(),
  };
}

/** Spotify's consent screen. `state` must be random and checked on the callback. */
export function buildAuthorizeUrl(state: string): string {
  const { id } = requireCredentials();
  const params = new URLSearchParams({
    client_id: id,
    response_type: "code",
    redirect_uri: spotifyRedirectUri(),
    scope: SPOTIFY_SCOPES.join(" "),
    state,
    show_dialog: "true",
  });
  return `${ACCOUNTS_URL}/authorize?${params.toString()}`;
}

/**
 * Completes the OAuth flow: trades the code for tokens, looks up the account
 * (GET /v1/me) and stores the refresh token and account. Throws on failure.
 */
export async function exchangeCode(code: string): Promise<SpotifyAccount> {
  const token = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: spotifyRedirectUri() });
  if (!token.refreshToken) throw new SpotifyError("missing_refresh_token");

  const me = obj((await apiGet("/me", token.accessToken)).json);
  const id = str(me?.id);
  const account: SpotifyAccount = {
    displayName: (str(me?.display_name) ?? id ?? "Spotify").slice(0, 100),
    url:
      spotifyLink(obj(me?.external_urls)?.spotify) ??
      (id ? `https://open.spotify.com/user/${encodeURIComponent(id)}` : "https://open.spotify.com"),
  };

  await db()
    .insert(schema.appSecrets)
    .values([
      { key: SPOTIFY_REFRESH_TOKEN_KEY, value: token.refreshToken },
      { key: SPOTIFY_ACCOUNT_KEY, value: JSON.stringify(account) },
    ])
    .onConflictDoUpdate({ target: schema.appSecrets.key, set: { value: sql`excluded.value` } });

  cachedAccess = {
    refreshToken: token.refreshToken,
    accessToken: token.accessToken,
    expiresAt: Date.now() + token.expiresIn * 1000,
  };
  revokedToken = null;
  setCachedSource({ value: { token: token.refreshToken, from: "database" }, until: Date.now() + TOKEN_SOURCE_TTL_MS });
  forgetResult();
  return account;
}

/**
 * Forgets the stored refresh token and account. Spotify has no revoke
 * endpoint; the owner can also remove the app at spotify.com/account/apps.
 */
export async function disconnectSpotify(): Promise<void> {
  cachedAccess = null;
  pendingRefresh = null;
  setCachedSource(null);
  forgetResult();
  await db()
    .delete(schema.appSecrets)
    .where(inArray(schema.appSecrets.key, [SPOTIFY_REFRESH_TOKEN_KEY, SPOTIFY_ACCOUNT_KEY, SPOTIFY_LAST_TRACK_KEY]));
  // Again, in case a poll re-read the token while the delete was in flight.
  cachedAccess = null;
  setCachedSource(null);
  forgetResult();
}

// ---------------------------------------------------------------------------
// Normalisers (pure; exported for tests)
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

function obj(value: unknown): Json | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function ms(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

function httpsUrl(value: unknown): URL | null {
  const s = str(value);
  if (!s) return null;
  try {
    const url = new URL(s);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** Only https links on spotify.com are passed through to the public site. */
function spotifyLink(value: unknown): string | null {
  const url = httpsUrl(value);
  return url && (url.hostname === "spotify.com" || url.hostname.endsWith(".spotify.com")) ? url.toString() : null;
}

function isoDate(value: unknown): string | null {
  const s = str(value);
  if (!s) return null;
  const date = new Date(s);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Picks a mid-size image: the smallest one at least `target` px wide (Spotify
 * sends 640/300/64 for albums), else the largest. Unsized lists fall back to
 * the second entry (Spotify lists images widest first).
 */
export function pickImage(images: unknown, target = 300): string | null {
  const list = (Array.isArray(images) ? images : []).flatMap((image) => {
    const o = obj(image);
    const url = httpsUrl(o?.url);
    return url ? [{ url: url.toString(), width: typeof o?.width === "number" && o.width > 0 ? o.width : 0 }] : [];
  });
  if (!list.length) return null;
  const sized = list.filter((i) => i.width > 0);
  if (!sized.length) return list[Math.min(1, list.length - 1)].url;
  const bigEnough = sized.filter((i) => i.width >= target).sort((a, b) => a.width - b.width);
  return (bigEnough[0] ?? sized.sort((a, b) => b.width - a.width)[0]).url;
}

function itemLink(item: Json, title: string, artist: string): string {
  const external = spotifyLink(obj(item.external_urls)?.spotify);
  if (external) return external;
  const uri = typeof item.uri === "string" ? item.uri.match(/^spotify:(track|episode):([A-Za-z0-9]+)$/) : null;
  if (uri) return `https://open.spotify.com/${uri[1]}/${uri[2]}`;
  // Local files have no Spotify page: link to a search instead.
  return `https://open.spotify.com/search/${encodeURIComponent([title, artist].filter(Boolean).join(" "))}`;
}

type ItemFields = Pick<SpotifyTrack, "title" | "artist" | "album" | "albumArt" | "url" | "durationMs">;

/** A track or podcast episode object from the Web API. */
function normaliseItem(value: unknown): ItemFields | null {
  const item = obj(value);
  const title = str(item?.name);
  if (!item || !title) return null;

  let artist: string;
  let album: string;
  let albumArt: string | null;
  const show = obj(item.show);
  if (item.type === "episode" || (show && item.type !== "track")) {
    // Episodes: the show stands in for both artist and album.
    artist = str(show?.name) ?? str(show?.publisher) ?? "";
    album = str(show?.name) ?? "";
    albumArt = pickImage(item.images) ?? pickImage(show?.images);
  } else {
    const artists = Array.isArray(item.artists) ? item.artists : [];
    artist = artists
      .map((a) => str(obj(a)?.name))
      .filter((name): name is string => Boolean(name))
      .join(", ");
    const albumObj = obj(item.album);
    album = str(albumObj?.name) ?? "";
    albumArt = pickImage(albumObj?.images);
  }

  return { title, artist, album, albumArt, url: itemLink(item, title, artist), durationMs: ms(item.duration_ms) };
}

/** GET /v1/me/player/currently-playing (200 body) → track, or null when nothing usable is playing. */
export function normaliseCurrentlyPlaying(json: unknown): SpotifyTrack | null {
  const body = obj(json);
  if (!body) return null;
  const type = body.currently_playing_type;
  if (type !== undefined && type !== "track" && type !== "episode") return null; // "ad", "unknown"
  const item = normaliseItem(body.item);
  if (!item) return null;
  const progress = ms(body.progress_ms);
  return {
    isPlaying: body.is_playing === true,
    title: item.title,
    artist: item.artist,
    album: item.album,
    albumArt: item.albumArt,
    url: item.url,
    progressMs: item.durationMs ? Math.min(progress, item.durationMs) : progress,
    durationMs: item.durationMs,
    playedAt: null,
  };
}

/** GET /v1/me/player/recently-played → the most recent track (not playing), or null. */
export function normaliseRecentlyPlayed(json: unknown): SpotifyTrack | null {
  const items = obj(json)?.items;
  const first = obj(Array.isArray(items) ? items[0] : null);
  const item = first ? normaliseItem(first.track) : null;
  if (!first || !item) return null;
  return {
    isPlaying: false,
    title: item.title,
    artist: item.artist,
    album: item.album,
    albumArt: item.albumArt,
    url: item.url,
    progressMs: 0,
    durationMs: item.durationMs,
    playedAt: isoDate(first.played_at),
  };
}
