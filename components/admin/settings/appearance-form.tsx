"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Checkbox, cx, Field, Input, Notice } from "@/components/admin/ui";
import { saveAppearanceSettingsAction } from "@/lib/admin/settings-actions";
import type { AppearanceSettings } from "@/lib/settings/schema";
import { SaveBar } from "./save-bar";
import { useUnsavedChanges } from "./use-unsaved-changes";

const PRESETS = [
  { name: "Royal blue", value: "#1F45F0" },
  { name: "Signal red", value: "#C8381E" },
  { name: "Ink blue", value: "#1F3A93" },
  { name: "Forest", value: "#1E5E3A" },
  { name: "Ochre", value: "#B7791F" },
  { name: "Pure ink", value: "#111110" },
] as const;

const PAPERS = {
  paper: { name: "Warm paper", value: "#F6F5F0", description: "The default: a soft, off-white sheet." },
  white: { name: "Pure white", value: "#FFFFFF", description: "Crisp white, for a starker page." },
} as const;

const TYPEFACES = {
  sans: {
    name: "Uniform sans",
    sample: "Aa",
    description: "One clean typeface for headlines, quotes and reading. Modern and consistent.",
  },
  serif: {
    name: "Editorial serif",
    sample: "Aa",
    description: "Newsreader headlines and reading, like a printed magazine. The first design.",
  },
} as const;

const HEX = /^#[0-9a-fA-F]{6}$/;

function luminance(hex: string) {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Edits the `appearance` setting: accent colour, paper tone, type style, reading progress. */
export function AppearanceForm({ initial, siteName }: { initial: AppearanceSettings; siteName: string }) {
  const toast = useToast();
  const uid = useId();
  const [baseline, setBaseline] = useState(initial);
  const [accentInput, setAccentInput] = useState(initial.accent.toUpperCase());
  const [paper, setPaper] = useState(initial.paper);
  const [typeface, setTypeface] = useState(initial.typeface);
  const [progress, setProgress] = useState(initial.showReadingProgress);
  const [saving, startSaving] = useTransition();

  const normalised = accentInput.trim().startsWith("#") ? accentInput.trim() : `#${accentInput.trim()}`;
  const accentValid = HEX.test(normalised);
  const accent = accentValid ? normalised.toUpperCase() : baseline.accent.toUpperCase();
  const dirty =
    accentInput.trim().toUpperCase() !== baseline.accent.toUpperCase() ||
    paper !== baseline.paper ||
    typeface !== baseline.typeface ||
    progress !== baseline.showReadingProgress;
  useUnsavedChanges(dirty);

  const paperHex = PAPERS[paper].value;
  const ratio = contrastRatio(accent, paperHex);
  const preset = PRESETS.find((p) => p.value === accent);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!accentValid) {
      toast.show("Use a 6-digit hex colour like #C8381E.", "error");
      return;
    }
    startSaving(async () => {
      const res = await saveAppearanceSettingsAction({ accent, paper, typeface, showReadingProgress: progress });
      if (!res.ok) return toast.show(res.error, "error");
      setBaseline(res.data);
      setAccentInput(res.data.accent.toUpperCase());
      toast.show("Appearance saved", "success");
    });
  }

  function discard() {
    setAccentInput(baseline.accent.toUpperCase());
    setPaper(baseline.paper);
    setTypeface(baseline.typeface);
    setProgress(baseline.showReadingProgress);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-10">
          {/* Accent */}
          <fieldset className="space-y-4">
            <legend className="label mb-1 text-ink">Accent colour</legend>
            <p className="text-[0.8125rem] text-muted">
              Used sparingly: category labels, links on hover, the reading progress bar and a few small marks.
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => {
                const selected = accent === p.value;
                return (
                  <label
                    key={p.value}
                    className={cx(
                      "flex cursor-pointer items-center gap-2.5 border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                      selected ? "border-ink bg-paper-2 text-ink" : "border-rule-soft text-ink-2 hover:border-ink",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${uid}-accent`}
                      value={p.value}
                      checked={selected}
                      onChange={() => setAccentInput(p.value)}
                      className="sr-only"
                    />
                    <span aria-hidden className="size-4 border border-ink/20" style={{ background: p.value }} />
                    {p.name}
                    <span className="sr-only"> ({p.value})</span>
                  </label>
                );
              })}
            </div>
            <Field
              label="Custom colour"
              htmlFor={`${uid}-hex`}
              error={accentValid ? null : "Use a 6-digit hex colour like #C8381E."}
              hint={preset ? `Preset: ${preset.name}.` : "Any colour; pick one that stays readable on the page."}
              className="max-w-xs"
            >
              <div className="flex">
                <input
                  type="color"
                  aria-label="Pick accent colour"
                  value={accent.toLowerCase()}
                  onChange={(e) => setAccentInput(e.target.value.toUpperCase())}
                  className="h-10 w-12 shrink-0 cursor-pointer border border-r-0 border-rule-soft bg-paper p-1"
                />
                <Input
                  id={`${uid}-hex`}
                  value={accentInput}
                  onChange={(e) => setAccentInput(e.target.value)}
                  aria-invalid={!accentValid || undefined}
                  maxLength={7}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono uppercase"
                />
              </div>
            </Field>
            {ratio < 3 ? (
              <Notice tone="warning">
                This colour has a contrast ratio of {ratio.toFixed(1)}:1 against the page. Small text in it will be hard
                to read; choose a darker shade.
              </Notice>
            ) : ratio < 4.5 ? (
              <Notice>
                Contrast {ratio.toFixed(1)}:1 against the page: fine for rules and large type, but below the 4.5:1
                recommended for small text.
              </Notice>
            ) : null}
          </fieldset>

          {/* Paper */}
          <fieldset className="space-y-3">
            <legend className="label mb-1 text-ink">Paper tone</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(PAPERS) as (keyof typeof PAPERS)[]).map((key) => {
                const option = PAPERS[key];
                const selected = paper === key;
                return (
                  <label
                    key={key}
                    className={cx(
                      "flex cursor-pointer items-start gap-3 border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                      selected ? "border-ink" : "border-rule-soft hover:border-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${uid}-paper`}
                      value={key}
                      checked={selected}
                      onChange={() => setPaper(key)}
                      className="sr-only"
                    />
                    <span aria-hidden className="size-10 shrink-0 border border-rule-soft" style={{ background: option.value }} />
                    <span>
                      <span className="block text-sm font-medium text-ink">{option.name}</span>
                      <span className="meta mt-0.5 block">{option.value}</span>
                      <span className="mt-1 block text-[0.8125rem] text-muted">{option.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Type style */}
          <fieldset className="space-y-3">
            <legend className="label mb-1 text-ink">Typography</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(TYPEFACES) as (keyof typeof TYPEFACES)[]).map((key) => {
                const option = TYPEFACES[key];
                const selected = typeface === key;
                return (
                  <label
                    key={key}
                    className={cx(
                      "flex cursor-pointer items-start gap-3 border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                      selected ? "border-ink" : "border-rule-soft hover:border-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${uid}-typeface`}
                      value={key}
                      checked={selected}
                      onChange={() => setTypeface(key)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      data-type={key}
                      className="headline grid size-10 shrink-0 place-items-center border border-rule-soft text-[1.35rem] text-ink"
                    >
                      {option.sample}
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-ink">{option.name}</span>
                      <span className="mt-1 block text-[0.8125rem] text-muted">{option.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Reading progress */}
          <fieldset className="space-y-3">
            <legend className="label mb-1 text-ink">Reading</legend>
            <Checkbox
              label="Show a reading progress bar on articles"
              description="A thin line in the accent colour across the top of the page that fills as the reader scrolls."
              checked={progress}
              onChange={(e) => setProgress(e.target.checked)}
            />
          </fieldset>
        </div>

        {/* Preview */}
        <section aria-labelledby={`${uid}-preview`} className="space-y-2 lg:sticky lg:top-6 lg:self-start">
          <h2 id={`${uid}-preview`} className="label text-ink">
            Preview
          </h2>
          <div aria-hidden data-type={typeface} className="border border-ink" style={{ background: paperHex }}>
            <div className="h-0.5 w-full bg-transparent">
              {progress ? <div className="h-full w-[38%]" style={{ background: accent }} /> : null}
            </div>
            <div className="border-b border-ink px-5 py-3">
              <span className="font-sans text-xs font-extrabold uppercase tracking-[-0.02em] text-ink">{siteName}</span>
            </div>
            <div className="px-5 pb-6 pt-5">
              <p className="label" style={{ color: accent }}>
                Markets · Technical analysis
              </p>
              <p className="headline mt-3 text-[1.75rem] text-ink">The patience of a trend</p>
              <p className="mt-3 font-serif text-[1.0625rem] leading-relaxed text-ink-2">
                Most of what we call analysis is learning to see ourselves more clearly.{" "}
                <span
                  className="text-ink underline decoration-1 underline-offset-[0.18em]"
                  style={{ textDecorationColor: accent }}
                >
                  Read the weekly note
                </span>
                .
              </p>
              <p className="meta mt-5">
                <span style={{ color: accent }}>●</span> 6 min read
              </p>
            </div>
          </div>
          <p className="text-[0.8125rem] text-muted">
            {PAPERS[paper].name} · {TYPEFACES[typeface].name.toLowerCase()} · accent {accent}
            {progress ? " · progress bar on" : " · progress bar off"}
          </p>
        </section>
      </div>

      <SaveBar dirty={dirty} saving={saving} onDiscard={discard} saveLabel="Save appearance" disabled={!accentValid} />
    </form>
  );
}
