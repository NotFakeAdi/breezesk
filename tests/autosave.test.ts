import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorState } from "@/lib/articles/schema";

const saveArticleAction = vi.fn();
vi.mock("@/lib/articles/actions", () => ({ saveArticleAction: (...args: unknown[]) => saveArticleAction(...args) }));

const { AutosaveController } = await import("@/components/editor/article/autosave");

function setup(version = 1) {
  const statuses: string[] = [];
  const ctrl = new AutosaveController((s) => statuses.push(s.kind), version);
  let body = "first";
  const onSaved = vi.fn();
  ctrl.configure({
    articleId: "a1",
    getState: () => ({ title: "T", slug: "t", content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: body }] }] } }) as unknown as EditorState,
    onSaved,
  });
  return { ctrl, onSaved, statuses, setBody: (b: string) => (body = b) };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const ok = (version: number) => ({ ok: true, version, savedAt: "2026-11-20T21:00:00.000Z", slug: "t" });

beforeEach(() => saveArticleAction.mockReset());
afterEach(() => vi.useRealTimers());

describe("autosave when the editor page is hidden (navigating away)", () => {
  it("saves edits still waiting for the debounce, using the text at that moment", async () => {
    const { ctrl, setBody } = setup();
    saveArticleAction.mockResolvedValue(ok(2));
    setBody("typed just before leaving");
    ctrl.markDirty();
    // What useAutosave's cleanup does: flush, then stop.
    const flushed = ctrl.flush();
    ctrl.stop();
    await flushed;
    expect(saveArticleAction).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(saveArticleAction.mock.calls[0][0].state)).toContain("typed just before leaving");
    expect(ctrl.hasUnsavedChanges()).toBe(false);
  });

  it("records a save that finishes after the page was hidden, so coming back isn't a false conflict", async () => {
    const { ctrl, onSaved } = setup(5);
    const pending = deferred<ReturnType<typeof ok>>();
    saveArticleAction.mockReturnValue(pending.promise);
    ctrl.markDirty();
    const flushed = ctrl.flush();
    ctrl.stop();
    pending.resolve(ok(6));
    await flushed;
    expect(ctrl.baseVersion).toBe(6);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(ctrl.hasUnsavedChanges()).toBe(false);
  });

  it("picks up unsaved edits again when the page is shown", async () => {
    vi.useFakeTimers();
    const { ctrl } = setup();
    ctrl.stop();
    ctrl.markDirty(); // e.g. the save on the way out failed
    expect(saveArticleAction).not.toHaveBeenCalled();
    saveArticleAction.mockResolvedValue(ok(2));
    ctrl.start();
    await vi.advanceTimersByTimeAsync(2000);
    expect(saveArticleAction).toHaveBeenCalledTimes(1);
    expect(ctrl.baseVersion).toBe(2);
  });
});

describe("Leave without saving", () => {
  it("drops pending edits: nothing is sent on the way out and the version is unchanged", async () => {
    const { ctrl } = setup(3);
    ctrl.markDirty();
    ctrl.discardPending();
    expect(ctrl.hasUnsavedChanges()).toBe(false);
    const flushed = ctrl.flush();
    ctrl.stop();
    await flushed;
    expect(saveArticleAction).not.toHaveBeenCalled();
    expect(ctrl.baseVersion).toBe(3);
  });

  it("still saves edits made after coming back", async () => {
    const { ctrl } = setup(3);
    ctrl.markDirty();
    ctrl.discardPending();
    saveArticleAction.mockResolvedValue(ok(4));
    ctrl.markDirty();
    await ctrl.flush();
    expect(saveArticleAction).toHaveBeenCalledTimes(1);
    expect(ctrl.baseVersion).toBe(4);
  });
});
