import { useEffect, useState } from "react";
import { saveArticleAction } from "@/lib/articles/actions";
import type { EditorArticle, EditorState, SaveResult } from "@/lib/articles/schema";

/**
 * Autosave state machine for the article editor.
 *
 * Guarantees
 *  - Exactly one save request in flight. Edits made meanwhile are saved by a
 *    follow-up request carrying the latest state.
 *  - Every request sends `baseVersion`; the server rejects stale writes with
 *    `conflict`, so an old request can never overwrite newer content.
 *  - A monotonic change counter is captured when a request is sent; a
 *    response only marks changes up to that counter as saved, never newer ones.
 *  - Debounce 1.5 s after the last change, at most 10 s while typing.
 *  - Network/server failures keep the dirty state and retry with backoff
 *    (2 s, 5 s, 10 s, 30 s…); conflicts stop autosaving until resolved.
 *  - Other operations (publish, restore, unpublish…) run through
 *    `exclusive()`, which waits for the in-flight save and pauses autosave.
 */

export type SaveStatus =
  | { kind: "clean" }
  | { kind: "saved"; at: string }
  | { kind: "dirty" }
  | { kind: "saving" }
  | { kind: "retrying"; offline: boolean; message?: string }
  | { kind: "unauthorised"; message: string }
  | { kind: "conflict"; current: EditorArticle; message: string }
  | { kind: "error"; message: string };

export type AutosaveConfig = {
  articleId: string;
  getState: () => EditorState;
  /** Called after a successful save with the server result and the exact state that was sent. */
  onSaved: (result: { version: number; savedAt: string; slug: string }, sent: EditorState) => void;
};

const DEBOUNCE_MS = 1500;
const MAX_WAIT_MS = 10_000;
const RETRY_DELAYS = [2000, 5000, 10_000, 30_000];
const UNAUTHORISED_DELAYS = [10_000, 30_000];

type Timer = ReturnType<typeof setTimeout>;

export class AutosaveController {
  private change = 0;
  private saved = 0;
  private version: number;
  private running: Promise<void> | null = null;
  private queued = false;
  private manualRequested = false;
  private busy = 0;
  private blocked: null | "conflict" | "gone" = null;
  private debounceTimer: Timer | null = null;
  private maxWaitTimer: Timer | null = null;
  private retryTimer: Timer | null = null;
  private attempt = 0;
  private lastSavedAt: string | null = null;
  private config: AutosaveConfig | null = null;
  private active = true;
  private statusKey = "clean";

  constructor(
    private readonly setStatus: (status: SaveStatus) => void,
    initialVersion: number,
  ) {
    this.version = initialVersion;
  }

  /* --------------------------- lifecycle --------------------------- */

  configure(config: AutosaveConfig) {
    this.config = config;
  }

  start() {
    this.active = true;
    // Coming back to a page that was hidden with edits still unsaved (the save on the way out failed).
    if (this.change > this.saved && !this.blocked && !this.busy && !this.running) this.schedule();
  }

  stop() {
    this.active = false;
    this.clearTimers();
    this.clearRetry();
  }

  /* ----------------------------- reads ----------------------------- */

  get baseVersion() {
    return this.version;
  }

  get changeCount() {
    return this.change;
  }

  /** True while there are edits the server has not confirmed (or a save is in flight). */
  hasUnsavedChanges() {
    return this.change > this.saved || this.running !== null;
  }

  isBlocked() {
    return this.blocked !== null;
  }

  /* ---------------------------- writes ----------------------------- */

  /** Record a local edit and schedule an autosave. */
  markDirty() {
    this.change++;
    if (this.blocked || !this.active) return;
    if (!this.running && !this.retryTimer) this.emit({ kind: "dirty" });
    this.schedule();
  }

  /**
   * Save now. Resolves once the save loop is idle (including any follow-up
   * save for edits made while a request was in flight).
   */
  flush(reason: "autosave" | "manual" = "autosave"): Promise<void> {
    this.clearTimers();
    if (reason === "manual") this.manualRequested = true;
    if (this.running) {
      this.queued = true;
      return this.running;
    }
    if (this.busy || this.blocked || !this.active) return Promise.resolve();
    this.clearRetry();
    this.running = this.loop().finally(() => {
      this.running = null;
      // A flush requested in the instant between the loop finishing and this cleanup.
      if (this.queued && !this.retryTimer && !this.busy && !this.blocked && this.active && this.change > this.saved) {
        void this.flush();
      }
    });
    return this.running;
  }

  /** Retry immediately (e.g. the browser came back online, or the editor signed in again). */
  retryNow() {
    if (!this.retryTimer) return;
    this.clearRetry();
    void this.flush();
  }

  /**
   * Run an operation that changes the article's version on the server.
   * Waits for any in-flight save and keeps autosave paused while it runs.
   */
  async exclusive<T>(fn: () => Promise<T>): Promise<T> {
    this.busy++;
    this.clearTimers();
    try {
      while (this.running) await this.running;
      return await fn();
    } finally {
      this.busy--;
      if (!this.busy && !this.blocked && this.active) {
        if (this.queued || this.manualRequested) void this.flush();
        else if (this.change > this.saved) this.schedule();
        else this.settle();
      }
    }
  }

  /** Inside `exclusive()`: save pending edits first. Resolves false if they could not be saved. */
  async saveIfDirty(): Promise<boolean> {
    if (this.blocked) return false;
    if (this.change === this.saved) return true;
    return this.saveOnce("autosave");
  }

  /** Forget local edits without saving them ("Leave without saving"). Keeps the server's version. */
  discardPending() {
    this.saved = this.change;
    this.manualRequested = false;
    this.queued = false;
    this.clearTimers();
    this.clearRetry();
    this.settle();
  }

  /** Record a successful write made by another operation (publish). */
  commit(version: number, counter: number, savedAt: string) {
    this.version = version;
    this.saved = Math.max(this.saved, counter);
    this.lastSavedAt = savedAt;
    this.attempt = 0;
    this.clearRetry();
    this.settle();
  }

  /** The server's version changed through a non-save operation (unpublish, archive…). */
  setVersion(version: number) {
    this.version = version;
  }

  /** Local state was replaced with the server's (reload, discard, restore): nothing is unsaved. */
  markClean(version: number) {
    if (this.blocked === "conflict") this.blocked = null;
    this.version = version;
    this.saved = this.change;
    this.manualRequested = false;
    this.queued = false;
    this.attempt = 0;
    this.clearTimers();
    this.clearRetry();
    this.lastSavedAt = null;
    this.settle(true);
  }

  enterConflict(current: EditorArticle, message: string) {
    this.blocked = "conflict";
    this.clearTimers();
    this.clearRetry();
    this.emit({ kind: "conflict", current, message });
  }

  /** Keep my version: adopt the server's version number and save over it. */
  overwrite(version: number) {
    this.blocked = null;
    this.version = version;
    void this.flush("manual");
  }

  /** Stop all saving permanently (article deleted). */
  block() {
    this.blocked = "gone";
    this.clearTimers();
    this.clearRetry();
  }

  unblock() {
    if (this.blocked === "gone") this.blocked = null;
    this.settle();
  }

  /* --------------------------- internals --------------------------- */

  private async loop() {
    while (!this.blocked && !this.busy && this.active) {
      const manual = this.manualRequested;
      if (!manual && this.change === this.saved) break;
      this.manualRequested = false;
      this.queued = false;
      const ok = await this.saveOnce(manual ? "manual" : "autosave");
      if (!ok) {
        // Retries (if any) are driven by the backoff timer, not by queued flushes.
        this.queued = false;
        break;
      }
      if (!this.queued && !this.manualRequested) break;
    }
  }

  private async saveOnce(reason: "autosave" | "manual"): Promise<boolean> {
    const config = this.config;
    if (!config) return false;
    const counter = this.change;
    const state = config.getState();
    this.emit({ kind: "saving" });
    let result: SaveResult;
    let thrown = false;
    try {
      result = await saveArticleAction({ id: config.articleId, baseVersion: this.version, state, reason });
    } catch {
      thrown = true;
      result = { ok: false, error: "Network error" };
    }

    if (result.ok) {
      // Recorded even if the editor was hidden meanwhile (the save on the way
      // out): otherwise coming back would send a stale version and show a
      // false "changed somewhere else" conflict.
      this.version = result.version;
      this.saved = Math.max(this.saved, counter);
      this.lastSavedAt = result.savedAt;
      this.attempt = 0;
      config.onSaved(result, state);
      if (!this.active) return false;
      this.settle();
      return true;
    }
    if (!this.active) return false;

    switch (result.code) {
      case "conflict":
        if (result.current) {
          this.enterConflict(result.current, result.error);
          return false;
        }
        break;
      case "unauthorised":
        this.emit({ kind: "unauthorised", message: result.error });
        this.scheduleRetry(UNAUTHORISED_DELAYS);
        return false;
      case "not_found":
        this.blocked = "gone";
        this.emit({ kind: "error", message: result.error });
        return false;
      case "invalid":
      case "slug_taken":
        // Not retryable as-is; the next edit schedules another attempt.
        this.emit({ kind: "error", message: result.error });
        return false;
    }
    const offline = thrown || (typeof navigator !== "undefined" && navigator.onLine === false);
    this.emit({ kind: "retrying", offline, message: offline ? undefined : result.error });
    this.scheduleRetry(RETRY_DELAYS);
    return false;
  }

  private schedule() {
    if (this.retryTimer || !this.active) return;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => void this.flush(), DEBOUNCE_MS);
    if (!this.maxWaitTimer) this.maxWaitTimer = setTimeout(() => void this.flush(), MAX_WAIT_MS);
  }

  private scheduleRetry(delays: number[]) {
    this.clearRetry();
    const delay = delays[Math.min(this.attempt, delays.length - 1)];
    this.attempt++;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.flush();
    }, delay);
  }

  private settle(force = false) {
    if (this.blocked && !force) return;
    if (this.change > this.saved) this.emit({ kind: "dirty" });
    else if (this.lastSavedAt) this.emit({ kind: "saved", at: this.lastSavedAt });
    else this.emit({ kind: "clean" });
  }

  private emit(status: SaveStatus) {
    const key =
      status.kind === "saved"
        ? `saved:${status.at}`
        : status.kind === "error" || status.kind === "unauthorised"
          ? `${status.kind}:${status.message}`
          : status.kind === "retrying"
            ? `retrying:${status.offline}:${status.message ?? ""}`
            : status.kind === "conflict"
              ? `conflict:${status.current.version}`
              : status.kind;
    if (key === this.statusKey) return;
    this.statusKey = key;
    this.setStatus(status);
  }

  private clearTimers() {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    if (this.maxWaitTimer) clearTimeout(this.maxWaitTimer);
    this.debounceTimer = null;
    this.maxWaitTimer = null;
  }

  private clearRetry() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }
}

/** React binding: owns the controller and wires browser events (online, tab hidden, refocus). */
export function useAutosave(initialVersion: number) {
  const [status, setStatus] = useState<SaveStatus>({ kind: "clean" });
  const [ctrl] = useState(() => new AutosaveController(setStatus, initialVersion));

  useEffect(() => {
    ctrl.start();
    const onOnline = () => ctrl.retryNow();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void ctrl.flush();
      else ctrl.retryNow();
    };
    const onFocus = () => ctrl.retryNow();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!ctrl.hasUnsavedChanges()) return;
      void ctrl.flush();
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      // Leaving the page (Next keeps it alive but hidden): save what's pending
      // now rather than dropping edits still waiting for the debounce.
      void ctrl.flush();
      ctrl.stop();
    };
  }, [ctrl]);

  return { status, ctrl };
}
