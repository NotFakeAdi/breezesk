"use client";

import { useId, useState } from "react";
import { Button, Dialog, Field, Input, Notice } from "@/components/admin/ui";
import type { ArticleStatus } from "@/lib/articles/schema";
import { Icon } from "../icons";
import { formatDateTime, localInputToDate, timeZoneLabel, toLocalInputValue } from "../lib/format";
import type { ArticleInfo } from "./model";

export type PublishResult =
  | { ok: true; status: ArticleStatus; slug: string; publishedAt: string | null }
  | { ok: false; error: string };

type Props = {
  open: boolean;
  onClose: () => void;
  info: ArticleInfo;
  /** There are saved-but-unpublished or unsaved edits. */
  pending: boolean;
  /** Saving is blocked by a conflict that must be resolved first. */
  blocked: boolean;
  /** `publishAt`: an ISO date, or "now" to publish by the server's clock (a fast browser clock would schedule it). */
  onPublish: (publishAt?: string) => Promise<PublishResult>;
  onUnpublish: () => Promise<{ ok: boolean; error?: string }>;
};

export function PublishDialog(props: Props) {
  const { open, onClose, info } = props;
  const title = info.status === "scheduled" ? "Scheduled" : info.status === "published" ? "Published" : "Publish";
  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm">
      {open ? <PublishPanel {...props} /> : null}
    </Dialog>
  );
}

function PublishPanel({ onClose, info, pending, blocked, onPublish, onUnpublish }: Props) {
  const id = useId();
  const [mode, setMode] = useState<"main" | "schedule" | "date" | "unpublish">("main");
  const [value, setValue] = useState("");
  const [future, setFuture] = useState(false);
  const [zone, setZone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Extract<PublishResult, { ok: true }> | null>(null);
  const live = info.status === "published";
  const scheduled = info.status === "scheduled";
  // Status when the dialog opened (info updates as soon as a publish succeeds).
  const [wasLive] = useState(live);

  async function publish(action: string, publishAt?: string) {
    setBusy(action);
    setError(null);
    const res = await onPublish(publishAt);
    setBusy(null);
    if (res.ok) setDone(res);
    else setError(res.error);
  }

  async function unpublish() {
    setBusy("unpublish");
    setError(null);
    const res = await onUnpublish();
    setBusy(null);
    if (res.ok) onClose();
    else setError(res.error ?? "Could not unpublish.");
  }

  function changeValue(next: string) {
    setValue(next);
    const date = localInputToDate(next);
    setFuture(!!date && date.getTime() > Date.now());
    setZone(timeZoneLabel(date ?? new Date()));
  }

  function openDatePicker(next: "schedule" | "date") {
    let base: Date;
    if (info.publishedAt && (next === "date" || scheduled)) base = new Date(info.publishedAt);
    else {
      // Default: the next full hour at least an hour from now.
      base = new Date(Date.now() + 2 * 60 * 60 * 1000);
      base.setMinutes(0, 0, 0);
    }
    changeValue(toLocalInputValue(base));
    setError(null);
    setMode(next);
  }

  function submitDate() {
    const date = localInputToDate(value);
    if (!date) return setError("Choose a date and time.");
    if (mode === "schedule" && date.getTime() <= Date.now() + 30_000) return setError("Choose a time in the future.");
    void publish(mode, date.toISOString());
  }

  if (done) {
    const isLive = done.status === "published";
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center bg-ink text-paper">
            <Icon name="check" size={14} />
          </span>
          <div>
            <p className="font-serif text-xl text-ink">
              {isLive ? (wasLive ? "Your changes are live." : "Published.") : "Scheduled."}
            </p>
            <p className="mt-1 text-sm text-muted">
              {isLive
                ? done.publishedAt
                  ? `Publication date: ${formatDateTime(done.publishedAt)}.`
                  : null
                : done.publishedAt
                  ? `It will go live on ${formatDateTime(done.publishedAt)}.`
                  : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {isLive ? (
            <a
              href={`/articles/${done.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 border border-ink px-4 font-sans text-sm font-medium hover:bg-ink hover:text-paper"
            >
              View article <Icon name="external" size={14} />
            </a>
          ) : null}
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  if (mode === "schedule" || mode === "date") {
    const date = localInputToDate(value);
    return (
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submitDate();
        }}
      >
        <Field
          label={mode === "schedule" ? "Publish on" : "Publication date"}
          htmlFor={id}
          hint={`Times are in your time zone: ${zone}.`}
        >
          <Input id={id} type="datetime-local" value={value} onChange={(e) => changeValue(e.target.value)} required autoFocus />
        </Field>
        {mode === "date" && future ? (
          <Notice tone="warning">That date is in the future: the article will be taken offline and scheduled until then.</Notice>
        ) : null}
        {mode === "date" && !future && date ? (
          <p className="text-sm text-muted">Back-dating changes the date shown to readers and the article’s place in listings.</p>
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setMode("main")} disabled={!!busy}>
            Back
          </Button>
          <Button type="submit" variant="primary" loading={!!busy}>
            {mode === "schedule" ? (scheduled ? "Reschedule" : "Schedule") : "Save date"}
          </Button>
        </div>
      </form>
    );
  }

  if (mode === "unpublish") {
    return (
      <div className="space-y-5">
        <p className="text-sm text-ink-2">
          {scheduled
            ? "The article goes back to drafts and will not be published automatically."
            : "Readers will no longer be able to see this article. It goes back to drafts with your latest edits."}
        </p>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setMode("main")} disabled={!!busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={unpublish} loading={busy === "unpublish"}>
            {scheduled ? "Unschedule" : "Unpublish"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {blocked ? <Notice tone="error">Resolve the save conflict before publishing.</Notice> : null}

      {live || scheduled ? (
        <div className="border-y border-rule-soft py-3">
          <p className="label text-muted">{scheduled ? "Goes live" : "Live since"}</p>
          <p className="mt-1 font-serif text-lg text-ink">{info.publishedAt ? formatDateTime(info.publishedAt) : "—"}</p>
          {pending ? (
            <p className="mt-2 text-sm text-accent">
              You have unpublished changes. {scheduled ? "Update the scheduled version to include them." : "Update to make them live."}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">No unpublished changes.</p>
          )}
        </div>
      ) : (
        <p className="text-sm text-ink-2">Publish this article now, or schedule it to go live later. Your latest edits are included.</p>
      )}

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="flex flex-col gap-2">
        {live ? (
          <>
            <Button variant="primary" onClick={() => publish("update")} disabled={!pending || blocked} loading={busy === "update"}>
              Update live article
            </Button>
            <Button variant="secondary" onClick={() => openDatePicker("date")} disabled={blocked || !!busy}>
              Change publish date…
            </Button>
            <Button variant="ghost" className="text-danger!" onClick={() => setMode("unpublish")} disabled={!!busy}>
              Unpublish
            </Button>
          </>
        ) : scheduled ? (
          <>
            {pending ? (
              <Button variant="primary" onClick={() => publish("update")} disabled={blocked} loading={busy === "update"}>
                Update scheduled version
              </Button>
            ) : null}
            <Button
              variant={pending ? "secondary" : "primary"}
              onClick={() => publish("now", "now")}
              disabled={blocked}
              loading={busy === "now"}
            >
              Publish now
            </Button>
            <Button variant="secondary" onClick={() => openDatePicker("schedule")} disabled={blocked || !!busy}>
              Reschedule…
            </Button>
            <Button variant="ghost" className="text-danger!" onClick={() => setMode("unpublish")} disabled={!!busy}>
              Unschedule
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" onClick={() => publish("now")} disabled={blocked} loading={busy === "now"}>
              Publish now
            </Button>
            <Button variant="secondary" onClick={() => openDatePicker("schedule")} disabled={blocked || !!busy}>
              Schedule…
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
