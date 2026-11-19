"use client";

/* eslint-disable @next/next/no-img-element -- YouTube thumbnail preview */
import { useId, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/admin/ui";
import { embedThumbnail, isValidEmbedId, parseEmbedInput, PROVIDER_LABEL, TRADINGVIEW_INTERVALS } from "@/lib/content/embeds";
import type { EmbedAttrs } from "@/lib/content/types";
import { useInitialFocus } from "../lib/use-initial-focus";

export const INTERVAL_LABELS: Record<(typeof TRADINGVIEW_INTERVALS)[number], string> = {
  "1": "1 minute",
  "5": "5 minutes",
  "15": "15 minutes",
  "30": "30 minutes",
  "60": "1 hour",
  "240": "4 hours",
  D: "1 day",
  W: "1 week",
  M: "1 month",
};

function initialInput(initial?: EmbedAttrs | null): string {
  if (!initial) return "";
  if (initial.provider === "youtube") return `https://www.youtube.com/watch?v=${initial.embedId}`;
  if (initial.provider === "vimeo") return `https://vimeo.com/${initial.embedId}`;
  return initial.embedId;
}

/**
 * Insert or edit a video / chart embed. Accepts a YouTube or Vimeo URL, a
 * TradingView chart URL, or a bare symbol such as BINANCE:BTCUSDT.
 */
export function EmbedDialog({
  initial,
  onClose,
  onSubmit,
}: {
  initial?: EmbedAttrs | null;
  onClose: () => void;
  onSubmit: (attrs: EmbedAttrs) => void;
}) {
  const inputId = useId();
  const inputRef = useInitialFocus<HTMLInputElement>();
  const [value, setValue] = useState(() => initialInput(initial));
  const [interval, setIntervalValue] = useState(initial?.interval || "D");
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [touched, setTouched] = useState(false);

  const parsed = parseEmbedInput(value);
  const valid = !!parsed && isValidEmbedId(parsed.provider, parsed.embedId);
  const thumb = parsed ? embedThumbnail(parsed.provider, parsed.embedId) : null;
  const error =
    touched && value.trim() && !valid
      ? "Paste a YouTube, Vimeo or TradingView link, or a symbol like BINANCE:BTCUSDT."
      : null;

  function submit() {
    setTouched(true);
    if (!parsed || !valid) return;
    onSubmit({
      provider: parsed.provider,
      embedId: parsed.embedId,
      interval: parsed.provider === "tradingview" ? interval : "D",
      caption: caption.trim(),
    });
    onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial ? "Edit embed" : "Embed video or chart"}
      description="YouTube, Vimeo or a live TradingView chart. Embeds load only when a reader clicks them."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!valid}>
            {initial ? "Save" : "Insert"}
          </Button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field
          label="Link or symbol"
          htmlFor={inputId}
          error={error}
          hint="e.g. https://youtu.be/…, https://vimeo.com/…, or NASDAQ:AAPL"
        >
          <Input
            id={inputId}
            ref={inputRef}
            value={value}
            aria-invalid={!!error || undefined}
            placeholder="Paste a URL or type a symbol"
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => setTouched(true)}
          />
        </Field>

        {parsed && valid ? (
          <div className="flex items-center gap-4 border border-rule-soft p-3">
            {thumb ? (
              <img src={thumb} alt="" className="aspect-video w-28 shrink-0 object-cover" />
            ) : (
              <span className="flex aspect-video w-28 shrink-0 items-center justify-center bg-ink font-mono text-[0.625rem] uppercase text-paper">
                {PROVIDER_LABEL[parsed.provider]}
              </span>
            )}
            <div className="min-w-0">
              <p className="label text-ink">{PROVIDER_LABEL[parsed.provider]}</p>
              <p className="meta mt-1 truncate normal-case">{parsed.embedId}</p>
            </div>
          </div>
        ) : null}

        {parsed?.provider === "tradingview" ? (
          <Field label="Interval" htmlFor={`${inputId}-interval`}>
            <Select id={`${inputId}-interval`} value={interval} onChange={(e) => setIntervalValue(e.target.value)}>
              {TRADINGVIEW_INTERVALS.map((iv) => (
                <option key={iv} value={iv}>
                  {INTERVAL_LABELS[iv]}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        <Field label="Caption" htmlFor={`${inputId}-caption`} hint="Optional. Shown under the embed.">
          <Input
            id={`${inputId}-caption`}
            value={caption}
            maxLength={1000}
            onChange={(e) => setCaption(e.target.value)}
          />
        </Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
