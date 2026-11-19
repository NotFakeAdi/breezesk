"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, EmptyState, Field, Input, Notice, Panel, Select } from "@/components/admin/ui";
import { saveSocialSettingsAction } from "@/lib/admin/settings-actions";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS, socialSchema, type SocialSettings } from "@/lib/settings/schema";
import { collectIssues } from "./issues";
import { SaveBar } from "./save-bar";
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
const snapshot = (value: Pick<SocialSettings, "links" | "discordId">) =>
  JSON.stringify({ links: value.links, discordId: value.discordId });

/** Edits `social`: the links list (platform + URL, in display order) and the Discord presence ID. */
export function SocialForm({ initial }: { initial: SocialSettings }) {
  const toast = useToast();
  const uid = useId();
  const nextKey = useRef(0);
  const [baseline, setBaseline] = useState(() => snapshot(initial));
  const [rows, setRows] = useState<Row[]>(() => initial.links.map((l, i) => ({ key: `i${i}`, ...l })));
  const [discordId, setDiscordId] = useState(initial.discordId);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, startSaving] = useTransition();

  const links = toPlain(rows);
  // The save action stores the whole parsed object, so every field is always sent.
  const values = { links, discordId };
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
      setSubmitted(false);
      setTouched({});
      toast.show("Social links saved", "success");
    });
  }

  function discard() {
    const restored = JSON.parse(baseline) as Pick<SocialSettings, "links" | "discordId">;
    setRows(restored.links.map((l) => ({ key: newKey(), ...l })));
    setDiscordId(restored.discordId);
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

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save social links" />
    </form>
  );
}
