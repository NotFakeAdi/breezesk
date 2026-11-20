"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, buttonClass, ConfirmDialog, cx, EmptyState, Field, Input, Notice, Panel, Select } from "@/components/admin/ui";
import { saveSocialSettingsAction } from "@/lib/admin/settings-actions";
import { disconnectSpotifyAction } from "@/lib/admin/spotify-actions";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS, socialSchema, type SocialSettings } from "@/lib/settings/schema";
import { httpsUrl, SPOTIFY_CONNECT_PATH, SPOTIFY_DASHBOARD_URL, type SpotifyNotice, type SpotifyStatus } from "@/lib/spotify-view";
import { collectIssues } from "./issues";
import { SaveBar } from "./save-bar";
import { Switch } from "./switch";
import { useUnsavedChanges } from "./use-unsaved-changes";

type Platform = (typeof SOCIAL_PLATFORMS)[number];
type Row = { key: string; platform: Platform; url: string };

const MAX_LINKS = 12;

const PLACEHOLDERS: Record<Platform, string> = {
  x: "https://x.com/yourhandle",
  discord: "https://discord.com/users/your-user-id",
  instagram: "https://instagram.com/yourhandle",
  youtube: "https://youtube.com/@yourchannel",
  github: "https://github.com/yourname",
  linkedin: "https://linkedin.com/in/yourname",
  tradingview: "https://tradingview.com/u/yourname/",
  telegram: "https://t.me/yourchannel",
  substack: "https://yourname.substack.com",
  email: "mailto:you@example.com",
  website: "https://example.com",
};

const toPlain = (rows: Row[]) => rows.map(({ platform, url }) => ({ platform, url }));
type Saved = Pick<SocialSettings, "links" | "discordId" | "showSpotify">;
const snapshot = (value: Saved) =>
  JSON.stringify({ links: value.links, discordId: value.discordId, showSpotify: value.showSpotify });

/**
 * Edits `social`: the links list (platform + URL, in display order), the
 * Discord presence ID and whether the Spotify widget shows. The Spotify
 * connection itself (OAuth tokens) lives outside these settings.
 */
export function SocialForm({
  initial,
  spotify,
  spotifyNotice = null,
}: {
  initial: SocialSettings;
  spotify: SpotifyStatus;
  spotifyNotice?: SpotifyNotice | null;
}) {
  const toast = useToast();
  const uid = useId();
  const nextKey = useRef(0);
  const [baseline, setBaseline] = useState(() => snapshot(initial));
  const [rows, setRows] = useState<Row[]>(() => initial.links.map((l, i) => ({ key: `i${i}`, ...l })));
  const [discordId, setDiscordId] = useState(initial.discordId);
  const [showSpotify, setShowSpotify] = useState(initial.showSpotify);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const links = toPlain(rows);
  // The save action stores the whole parsed object, so every field is always sent.
  const values = { links, discordId, showSpotify };
  const dirty = snapshot(values) !== baseline;
  useUnsavedChanges(dirty);

  const validation = socialSchema.safeParse(values);
  const errors = collectIssues(validation.success ? null : validation.error);
  const discordIdError = submitted || touched.discordId ? (errors.discordId ?? null) : null;
  const full = rows.length >= MAX_LINKS;

  function newKey() {
    nextKey.current += 1;
    return `n${nextKey.current}`;
  }

  function addRow() {
    if (full) return;
    const used = new Set(rows.map((r) => r.platform));
    const platform = SOCIAL_PLATFORMS.find((p) => !used.has(p)) ?? "website";
    const key = newKey();
    setRows((r) => [...r, { key, platform, url: "" }]);
    requestAnimationFrame(() => document.getElementById(`${uid}-${key}-url`)?.focus());
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function move(index: number, delta: -1 | 1) {
    setRows((r) => {
      const next = [...r];
      const [row] = next.splice(index, 1);
      next.splice(index + delta, 0, row);
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.success) {
      toast.show("Fix the highlighted fields before saving.", "error");
      return;
    }
    startSaving(async () => {
      const res = await saveSocialSettingsAction(values);
      if (!res.ok) return toast.show(res.error, "error");
      setBaseline(snapshot(res.data));
      setRows(res.data.links.map((l) => ({ key: newKey(), ...l })));
      setDiscordId(res.data.discordId);
      setShowSpotify(res.data.showSpotify);
      setSubmitted(false);
      setTouched({});
      toast.show("Social links saved", "success");
    });
  }

  function discard() {
    const restored = JSON.parse(baseline) as Saved;
    setRows(restored.links.map((l) => ({ key: newKey(), ...l })));
    setDiscordId(restored.discordId);
    setShowSpotify(restored.showSpotify);
    setSubmitted(false);
    setTouched({});
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-4xl space-y-6">
      {rows.length ? (
        <ol className="border-t border-ink">
          {rows.map((row, index) => {
            const urlError = submitted || touched[row.key] ? (errors[`links.${index}.url`] ?? null) : null;
            const platformError = errors[`links.${index}.platform`] ?? null;
            const name = `${SOCIAL_LABELS[row.platform]} link`;
            return (
              <li
                key={row.key}
                className="grid gap-3 border-b border-rule-soft py-4 sm:grid-cols-[1.5rem_11rem_minmax(0,1fr)_auto] sm:items-start"
              >
                <span className="meta tabular pt-3">{String(index + 1).padStart(2, "0")}</span>
                <Field label="Platform" htmlFor={`${uid}-${row.key}-platform`} error={platformError}>
                  <Select
                    id={`${uid}-${row.key}-platform`}
                    value={row.platform}
                    onChange={(e) => update(row.key, { platform: e.target.value as Platform })}
                  >
                    {SOCIAL_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {SOCIAL_LABELS[p]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label={row.platform === "email" ? "Address" : "URL"}
                  htmlFor={`${uid}-${row.key}-url`}
                  error={urlError}
                  hint={row.platform === "email" ? "Write it as mailto:you@example.com" : undefined}
                >
                  <Input
                    id={`${uid}-${row.key}-url`}
                    value={row.url}
                    onChange={(e) => update(row.key, { url: e.target.value })}
                    onBlur={() => setTouched((t) => ({ ...t, [row.key]: true }))}
                    placeholder={PLACEHOLDERS[row.platform]}
                    aria-invalid={!!urlError || undefined}
                    inputMode={row.platform === "email" ? "email" : "url"}
                    spellCheck={false}
                    autoComplete="off"
                    className="font-mono text-[0.8125rem]"
                  />
                </Field>
                <div className="flex items-center gap-0.5 sm:pt-6">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${name} up`}
                  >
                    <span aria-hidden>↑</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    aria-label={`Move ${name} down`}
                  >
                    <span aria-hidden>↓</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
                    aria-label={`Remove ${name}`}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState
          title="No social links yet"
          description="Add the places readers can reach you: X, Telegram, Discord, an email address, and anything else. The footer shows those four first."
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={addRow} disabled={full}>
          Add link
        </Button>
        <span className="meta tabular">
          {rows.length}/{MAX_LINKS}
        </span>
      </div>
      {full ? <Notice>You have reached the limit of {MAX_LINKS} links.</Notice> : null}

      <Panel title="Discord presence" description="Your live Discord status on the public site, with a link to your profile.">
        <Field
          label="Discord user ID (for live presence)"
          htmlFor={`${uid}-discordId`}
          error={discordIdError}
          hint="Shows your live Discord status on the site via Lanyard. Join discord.gg/lanyard with this account for it to work. Leave empty to hide it."
          className="max-w-md"
        >
          <Input
            id={`${uid}-discordId`}
            value={discordId}
            onChange={(e) => setDiscordId(e.target.value.replace(/\s+/g, ""))}
            onBlur={() => setTouched((t) => ({ ...t, discordId: true }))}
            placeholder="514455600508436491"
            aria-invalid={!!discordIdError || undefined}
            inputMode="numeric"
            spellCheck={false}
            autoComplete="off"
            className="font-mono text-[0.8125rem] tabular"
          />
        </Field>
      </Panel>

      <SpotifyPanel
        status={spotify}
        notice={spotifyNotice}
        showSpotify={showSpotify}
        onShowSpotifyChange={setShowSpotify}
        switchId={`${uid}-showSpotify`}
        error={errors.showSpotify ?? null}
      />

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save social links" />
    </form>
  );
}

/* ------------------------------- Spotify --------------------------------- */

/**
 * Connection status, setup steps and the show/hide switch. Connecting is a
 * full navigation to the OAuth route; disconnecting is a Server Action.
 * The switch is part of the social settings and is saved with the form.
 */
function SpotifyPanel({
  status,
  notice,
  showSpotify,
  onShowSpotifyChange,
  switchId,
  error,
}: {
  status: SpotifyStatus;
  notice: SpotifyNotice | null;
  showSpotify: boolean;
  onShowSpotifyChange: (value: boolean) => void;
  switchId: string;
  error: string | null;
}) {
  const toast = useToast();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [disconnecting, startDisconnect] = useTransition();
  const state = !status.configured ? "not-configured" : status.connected ? "connected" : "not-connected";
  const accountUrl = httpsUrl(status.account?.url);

  // The notice comes from `?spotify=…` after the OAuth callback: show it once,
  // and drop the parameter so a reload (or router.refresh) does not repeat it.
  useEffect(() => {
    if (!notice) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("spotify")) return;
    url.searchParams.delete("spotify");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [notice]);

  function disconnect() {
    startDisconnect(async () => {
      try {
        const res = await disconnectSpotifyAction();
        if (!res.ok) {
          toast.show(res.error, "error");
          return;
        }
      } catch {
        toast.show("Could not reach the server. Try again.", "error");
        return;
      }
      setConfirming(false);
      toast.show("Spotify disconnected", "success");
      router.refresh();
    });
  }

  return (
    <Panel
      title="Spotify"
      description="The track you are listening to (or the last one you played), beside your Discord status on the homepage and in the footer."
    >
      <div className="space-y-5">
        {notice ? <Notice tone={notice.tone}>{notice.message}</Notice> : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2.5 text-sm text-ink">
            <span
              aria-hidden
              className={cx(
                "size-2 shrink-0",
                state === "connected" ? "bg-success" : state === "not-connected" ? "bg-accent" : "bg-muted",
              )}
            />
            {state === "connected" ? (
              <span className="min-w-0">
                Connected as{" "}
                {status.account && accountUrl ? (
                  <a
                    href={accountUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium underline decoration-rule-soft underline-offset-4 hover:decoration-ink"
                  >
                    {status.account.displayName}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <span className="font-medium">{status.account?.displayName || "your Spotify account"}</span>
                )}
              </span>
            ) : state === "not-connected" ? (
              "Not connected"
            ) : (
              "Not configured"
            )}
          </p>
          {state === "not-connected" ? (
            // A plain link: the OAuth flow is a full-page redirect to Spotify and back.
            <a href={SPOTIFY_CONNECT_PATH} className={buttonClass("primary")}>
              Connect Spotify
            </a>
          ) : state === "connected" ? (
            <Button onClick={() => setConfirming(true)} disabled={disconnecting}>
              Disconnect
            </Button>
          ) : null}
        </div>

        {state === "not-configured" ? (
          <SpotifySetup redirectUri={status.redirectUri} />
        ) : (
          <details className="border-t border-rule-soft pt-4">
            <summary className="label cursor-pointer select-none text-muted hover:text-ink">Setup</summary>
            <div className="mt-4">
              <SpotifySetup redirectUri={status.redirectUri} />
            </div>
          </details>
        )}

        <div className="border-t border-rule-soft pt-5">
          <div className="flex items-start gap-3">
            <Switch id={switchId} checked={showSpotify} onChange={onShowSpotifyChange} label="Show what I’m playing" />
            <div className="min-w-0">
              <label htmlFor={switchId} className="cursor-pointer text-sm text-ink">
                Show what I’m playing
              </label>
              <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">
                On the homepage and in the footer, once Spotify is connected. Saved with the rest of this page.
              </p>
              {error ? (
                <p className="mt-1 text-[0.8125rem] text-danger" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => !disconnecting && setConfirming(false)}
        onConfirm={disconnect}
        loading={disconnecting}
        title="Disconnect Spotify?"
        description="The site stops showing what you play, and the saved Spotify access is removed. You can connect again at any time."
        confirmLabel="Disconnect"
      />
    </Panel>
  );
}

/** The one-time setup, in the order it has to happen. */
function SpotifySetup({ redirectUri }: { redirectUri: string }) {
  const code = "font-mono text-[0.8125rem] text-ink";
  return (
    <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink-2 marker:font-mono marker:text-[0.75rem] marker:text-muted">
      <li>
        In the{" "}
        <a
          href={SPOTIFY_DASHBOARD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink"
        >
          Spotify developer dashboard
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        , create an app (or open yours) and add this Redirect URI:
        {redirectUri ? <CopyValue value={redirectUri} label="Redirect URI" /> : null}
      </li>
      <li>In the app’s User Management, add the Spotify account you listen on.</li>
      <li>
        In Vercel → Settings → Environment Variables, add <code className={code}>SPOTIFY_CLIENT_ID</code> and{" "}
        <code className={code}>SPOTIFY_CLIENT_SECRET</code> from the app, then redeploy.
      </li>
      <li>Come back here and select Connect Spotify.</li>
    </ol>
  );
}

function CopyValue({ value, label }: { value: string; label: string }) {
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.show(`${label} copied`, "success");
    } catch {
      toast.show("Copy failed. Select the text and copy it instead.", "error");
    }
  }

  return (
    <span className="mt-2 flex max-w-xl items-stretch border border-rule-soft bg-paper-2">
      <code className="min-w-0 flex-1 select-all break-all px-3 py-2 font-mono text-[0.8125rem] leading-snug text-ink">{value}</code>
      <Button size="sm" variant="ghost" onClick={copy} className="h-auto! shrink-0 border-l-rule-soft" aria-label={`Copy ${label}`}>
        Copy
      </Button>
    </span>
  );
}
