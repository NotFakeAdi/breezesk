"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type MouseEvent } from "react";
import { useToast } from "@/components/admin/toast";
import { Button, ConfirmDialog, Dialog } from "@/components/admin/ui";
import {
  archiveArticleAction,
  deleteArticleAction,
  discardChangesAction,
  duplicateArticleAction,
  ensureTagsAction,
  getEditorArticleAction,
  publishArticleAction,
  restoreArchivedAction,
  restoreRevisionAction,
  unpublishArticleAction,
} from "@/lib/articles/actions";
import type { EditorArticle, EditorState } from "@/lib/articles/schema";
import type { JSONContent } from "@/lib/content/types";
import { updateMediaAction } from "@/lib/media/actions";
import type { MediaItem } from "@/lib/media/service";
import { slugify } from "@/lib/slug";
import { useAutosave } from "./article/autosave";
import { AutoLayoutDialog, type AutoLayoutResult } from "./article/AutoLayoutDialog";
import { SaveBanners } from "./article/Banners";
import {
  computeStats,
  infoFrom,
  initialSlugAuto,
  isCommitted,
  metaFrom,
  plainDoc,
  type ArticleInfo,
  type Meta,
  type Taxonomy,
  type TaxonomyItem,
} from "./article/model";
import { PublishDialog, type PublishResult } from "./article/PublishDialog";
import { RevisionsDialog } from "./article/RevisionsDialog";
import { PostPanel } from "./article/sidebar/PostPanel";
import { SeoPanel } from "./article/sidebar/SeoPanel";
import { Sidebar } from "./article/sidebar/Sidebar";
import { TitleFields } from "./article/TitleFields";
import { TopBar, type MoreAction } from "./article/TopBar";
import { EditorBubbleMenu } from "./BubbleMenu";
import { EditorDialogs } from "./EditorDialogs";
import { createExtensions } from "./extensions";
import { useMediaQuery } from "./lib/platform";
import { SURFACE_CLASS } from "./surface";
import { EditorToolbar } from "./toolbar/Toolbar";

export type ArticleEditorProps = {
  article: EditorArticle;
  taxonomy: Taxonomy;
  /** Media items referenced by the cover / social image, keyed by id (for previews). */
  media: Record<string, MediaItem>;
  siteUrl: string;
};

type OpResult = { ok: true } | { ok: false; error: string };
type ConfirmKind = Exclude<MoreAction, "duplicate" | "restoreArchived"> | "reload" | "overwrite";

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

/**
 * The full-screen article editor: top bar, formatting toolbar, WYSIWYG canvas
 * and the settings sidebar. Saving is delegated to the autosave controller
 * (article/autosave.ts); every server operation that changes the article's
 * version runs through `ctrl.exclusive()` so requests never race.
 */
export function ArticleEditor({ article, taxonomy: initialTaxonomy, media: initialMedia, siteUrl }: ArticleEditorProps) {
  const id = article.id;
  const router = useRouter();
  const toast = useToast();
  const isDesktop = useMediaQuery("(min-width: 64rem)", true);

  const [info, setInfo] = useState<ArticleInfo>(() => infoFrom(article));
  const [meta, setMeta] = useState<Meta>(() => metaFrom(article.state));
  const metaRef = useRef<Meta>(meta);
  const [slugAuto, setSlugAuto] = useState(() => initialSlugAuto(article));
  const [taxonomy, setTaxonomy] = useState(initialTaxonomy);
  const [media, setMedia] = useState(initialMedia);
  const [stats, setStats] = useState(() => computeStats(article.state.content));
  const [resetKey, setResetKey] = useState(0);
  const [titleInvalid, setTitleInvalid] = useState(false);

  const [publishOpen, setPublishOpen] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [desktopPanel, setDesktopPanel] = useState(true);
  const [drawer, setDrawer] = useState(false);

  const { status, ctrl } = useAutosave(article.version);
  const [extensions] = useState(() => createExtensions({ placeholder: "Tell your story…" }));
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: article.state.content,
    editorProps: { attributes: { class: SURFACE_CLASS, "aria-label": "Article body", spellcheck: "true" } },
  });

  // With Cache Components, Next keeps this page alive but hidden when you
  // navigate away (React <Activity>), and browser Back shows it again with the
  // props it first loaded with. Hiding tears down effects, so TipTap destroys
  // the editor and later rebuilds it from `article.state.content`, the body
  // as it was when the page first opened. `latestDoc` keeps what you last
  // wrote so the rebuilt editor shows that instead (and autosave never sends
  // the old body over newer work).
  const latestDoc = useRef<JSONContent | null>(null);
  const lastEditor = useRef<typeof editor>(null);
  /** Set by "Leave without saving": reload the server copy if this page is shown again. */
  const reloadOnShow = useRef(false);
  /** While the URL field is focused, the server's cleaned-up slug waits until you leave it. */
  const slugFocused = useRef(false);
  const pendingSlug = useRef<{ sent: string; result: string } | null>(null);

  /* ------------------------------ state ------------------------------ */

  const getState = useCallback(
    (): EditorState => ({
      ...metaRef.current,
      content:
        editor && !editor.isDestroyed
          ? plainDoc(editor.getJSON())
          : latestDoc.current
            ? plainDoc(latestDoc.current)
            : article.state.content,
    }),
    [editor, article.state.content],
  );

  const adoptSlug = useCallback((sent: string, result: string) => {
    if (result !== sent && metaRef.current.slug === sent) {
      metaRef.current = { ...metaRef.current, slug: result };
      setMeta(metaRef.current);
    }
  }, []);

  const onSaved = useCallback(
    (result: { slug: string }, sent: EditorState) => {
      // The server may normalise or de-duplicate the slug. Adopt it unless the field changed since this
      // request, and not while you're typing in it ("markets-" would become "markets" mid-word).
      if (slugFocused.current) pendingSlug.current = { sent: sent.slug, result: result.slug };
      else adoptSlug(sent.slug, result.slug);
      setInfo((i) => (isCommitted(i.status) && !i.hasPendingChanges ? { ...i, hasPendingChanges: true } : i));
    },
    [adoptSlug],
  );

  const onSlugFocusChange = useCallback(
    (focused: boolean) => {
      slugFocused.current = focused;
      if (focused) return;
      const pending = pendingSlug.current;
      pendingSlug.current = null;
      if (pending) adoptSlug(pending.sent, pending.result);
    },
    [adoptSlug],
  );

  useEffect(() => {
    ctrl.configure({ articleId: id, getState, onSaved });
  });

  const updateMeta = useCallback(
    (patch: Partial<Meta>) => {
      metaRef.current = { ...metaRef.current, ...patch };
      setMeta(metaRef.current);
      ctrl.markDirty();
    },
    [ctrl],
  );

  /** Replace everything local with a server copy (reload, discard, restore). Nothing is marked dirty. */
  const applyArticle = useCallback(
    (a: EditorArticle) => {
      const m = metaFrom(a.state);
      metaRef.current = m;
      setMeta(m);
      setInfo(infoFrom(a));
      setSlugAuto(initialSlugAuto(a));
      latestDoc.current = a.state.content;
      if (editor && !editor.isDestroyed) {
        editor.chain().setMeta("addToHistory", false).setContent(a.state.content, { emitUpdate: false }).run();
      }
      setStats(computeStats(a.state.content));
      setResetKey((k) => k + 1);
      ctrl.markClean(a.version);
    },
    [editor, ctrl],
  );

  // A rebuilt editor (the page was hidden and shown again) gets the latest body back.
  useEffect(() => {
    if (!editor) return;
    if (lastEditor.current && lastEditor.current !== editor && latestDoc.current) {
      editor.chain().setMeta("addToHistory", false).setContent(latestDoc.current, { emitUpdate: false }).run();
    }
    lastEditor.current = editor;
    return () => {
      // TipTap destroys the editor a tick after this runs, so it can still be read here.
      if (!editor.isDestroyed) latestDoc.current = editor.getJSON() as JSONContent;
    };
  }, [editor]);

  // Shown again after being hidden: pick up anything that changed on the server meanwhile
  // (another tab, an action on the articles list), or drop edits you chose to leave unsaved.
  const applyArticleRef = useRef(applyArticle);
  useEffect(() => {
    applyArticleRef.current = applyArticle;
  });
  const shownBefore = useRef(false);
  const onShow = useEffectEvent(() => {
    if (!shownBefore.current) {
      shownBefore.current = true;
      return;
    }
    void ctrl.exclusive(async () => {
      let res: Awaited<ReturnType<typeof getEditorArticleAction>>;
      try {
        res = await getEditorArticleAction(id);
      } catch {
        return;
      }
      if (!res.ok || ctrl.hasUnsavedChanges() || ctrl.isBlocked()) return;
      if (reloadOnShow.current || res.data.version !== ctrl.baseVersion) applyArticleRef.current(res.data);
      else setInfo(infoFrom(res.data));
      reloadOnShow.current = false;
    });
  });
  useEffect(() => onShow(), []);

  // Body edits → autosave + (debounced) word count.
  useEffect(() => {
    if (!editor) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onUpdate = () => {
      ctrl.markDirty();
      clearTimeout(timer);
      timer = setTimeout(() => setStats(computeStats(editor.getJSON() as JSONContent)), 400);
    };
    editor.on("update", onUpdate);
    return () => {
      editor.off("update", onUpdate);
      clearTimeout(timer);
    };
  }, [editor, ctrl]);

  /* ---------------------------- operations ---------------------------- */

  const manualSave = useCallback(async () => {
    if (ctrl.isBlocked()) {
      toast.show("Resolve the save conflict first.", "error");
      return;
    }
    await ctrl.flush("manual");
    if (!ctrl.hasUnsavedChanges() && !ctrl.isBlocked()) toast.show("Saved — version added to history", "success");
  }, [ctrl, toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void manualSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [manualSave]);

  const refreshInfo = useCallback(async () => {
    const res = await getEditorArticleAction(id);
    if (res.ok) {
      setInfo(infoFrom(res.data));
      ctrl.setVersion(res.data.version);
    }
    return res.ok;
  }, [id, ctrl]);

  const publish = useCallback(
    (publishAt?: string): Promise<PublishResult> =>
      ctrl.exclusive(async () => {
        const counter = ctrl.changeCount;
        const state = getState();
        let res: Awaited<ReturnType<typeof publishArticleAction>>;
        try {
          res = await publishArticleAction({ id, baseVersion: ctrl.baseVersion, state, publishAt });
        } catch {
          return { ok: false, error: NETWORK_ERROR };
        }
        if (!res.ok) {
          if (res.code === "conflict" && res.current) ctrl.enterConflict(res.current, res.error);
          if (res.code === "invalid" && /title/i.test(res.error)) setTitleInvalid(true);
          return { ok: false, error: res.error };
        }
        ctrl.commit(res.version, counter, res.savedAt);
        const slug = res.slug ?? state.slug;
        if (slug !== state.slug && metaRef.current.slug === state.slug) {
          metaRef.current = { ...metaRef.current, slug };
          setMeta(metaRef.current);
        }
        const next: ArticleInfo = {
          status: res.status ?? "published",
          publishedAt: res.publishedAt ?? null,
          hasPendingChanges: false,
          liveSlug: slug,
        };
        setInfo(next);
        setSlugAuto(false);
        return { ok: true, status: next.status, slug, publishedAt: next.publishedAt };
      }),
    [ctrl, getState, id],
  );

  async function updateLive() {
    setPublishing(true);
    const res = await publish();
    setPublishing(false);
    if (res.ok) toast.show(res.status === "scheduled" ? "Scheduled version updated" : "Your changes are live", "success");
    else toast.show(res.error, "error");
  }

  const withdraw = useCallback(
    (to: "unpublish" | "archive"): Promise<OpResult> =>
      ctrl.exclusive(async () => {
        if (!(await ctrl.saveIfDirty())) return { ok: false, error: "Your latest changes couldn't be saved first. Try again." };
        try {
          const res = to === "unpublish" ? await unpublishArticleAction(id) : await archiveArticleAction(id);
          if (!res.ok) return { ok: false, error: res.error };
          await refreshInfo();
          return { ok: true };
        } catch {
          return { ok: false, error: NETWORK_ERROR };
        }
      }),
    [ctrl, id, refreshInfo],
  );

  const restoreArchived = () =>
    ctrl.exclusive(async () => {
      try {
        const res = await restoreArchivedAction(id);
        if (!res.ok) return toast.show(res.error, "error");
        await refreshInfo();
        toast.show("Restored to drafts", "success");
      } catch {
        toast.show(NETWORK_ERROR, "error");
      }
    });

  const discard = (): Promise<OpResult> =>
    ctrl.exclusive(async () => {
      try {
        const res = await discardChangesAction(id);
        if (!res.ok) return { ok: false, error: res.error };
        applyArticle(res.data);
        return { ok: true };
      } catch {
        return { ok: false, error: NETWORK_ERROR };
      }
    });

  const duplicate = () =>
    ctrl.exclusive(async () => {
      if (!(await ctrl.saveIfDirty())) return toast.show("Your latest changes couldn't be saved first. Try again.", "error");
      try {
        const res = await duplicateArticleAction(id);
        if (!res.ok) return toast.show(res.error, "error");
        toast.show("Duplicated — editing the copy", "success");
        router.push(`/admin/articles/${res.data.id}/edit`);
      } catch {
        toast.show(NETWORK_ERROR, "error");
      }
    });

  const remove = (): Promise<OpResult> =>
    ctrl.exclusive(async () => {
      ctrl.block();
      try {
        const res = await deleteArticleAction(id);
        if (!res.ok) {
          ctrl.unblock();
          return { ok: false, error: res.error };
        }
        toast.show("Article deleted", "success");
        router.push("/admin/articles");
        return { ok: true };
      } catch {
        ctrl.unblock();
        return { ok: false, error: NETWORK_ERROR };
      }
    });

  const restoreRevision = useCallback(
    (revisionId: string): Promise<OpResult> =>
      ctrl.exclusive(async () => {
        if (!(await ctrl.saveIfDirty()))
          return { ok: false, error: "Your latest changes couldn't be saved first, so nothing was restored." };
        try {
          const res = await restoreRevisionAction({ id, revisionId, baseVersion: ctrl.baseVersion });
          if (!res.ok) {
            if (res.code === "conflict" && res.current) ctrl.enterConflict(res.current, res.error);
            return { ok: false, error: res.error };
          }
          const fresh = await getEditorArticleAction(id);
          // If the reload fails, keep the old version number: the next save then reports a conflict instead of overwriting the restore.
          if (!fresh.ok) return { ok: false, error: "Restored, but the editor couldn't load it. Reload the page." };
          applyArticle(fresh.data);
          toast.show("Version restored", "success");
          return { ok: true };
        } catch {
          return { ok: false, error: NETWORK_ERROR };
        }
      }),
    [ctrl, id, applyArticle, toast],
  );

  async function preview() {
    const win = window.open("", "_blank");
    if (win) {
      try {
        win.document.title = "Preparing preview…";
        win.document.body.style.font = "14px system-ui, sans-serif";
        win.document.body.style.padding = "2rem";
        win.document.body.textContent = "Saving your latest changes…";
      } catch {
        /* ignore */
      }
    }
    await ctrl.flush();
    if (ctrl.hasUnsavedChanges() || ctrl.isBlocked())
      toast.show("Your latest changes aren't saved yet, so the preview may be out of date.", "error");
    if (win) win.location.href = `/preview/${id}`;
    else toast.show("Allow pop-ups for this site to open the preview.", "error");
  }

  async function createTag(name: string): Promise<TaxonomyItem | null> {
    try {
      const res = await ensureTagsAction([name]);
      if (!res.ok) {
        toast.show(res.error, "error");
        return null;
      }
      const tag = res.data[0];
      if (!tag) return null;
      setTaxonomy((t) =>
        t.tags.some((x) => x.id === tag.id) ? t : { ...t, tags: [...t.tags, tag].sort((a, b) => a.name.localeCompare(b.name)) },
      );
      return tag;
    } catch {
      toast.show(NETWORK_ERROR, "error");
      return null;
    }
  }

  function applyLayout(result: AutoLayoutResult) {
    if (!editor || editor.isDestroyed) return;
    // One transaction, so a single Undo restores the text as it was. The
    // document is checked first: without errorOnInvalidContent, TipTap would
    // quietly swap an invalid document for an empty one and wipe the article.
    try {
      editor.chain().setContent(result.doc, { emitUpdate: true, errorOnInvalidContent: true }).run();
    } catch {
      toast.show("Auto layout couldn't apply that layout, so nothing was changed.", "error");
      return;
    }
    if (Object.keys(result.meta).length) updateMeta(result.meta);
    if (result.media.length)
      setMedia((m) => {
        const next = { ...m };
        for (const item of result.media) next[item.id] ??= item;
        return next;
      });
    for (const { id: mediaId, alt } of result.mediaAlt) {
      updateMediaAction(mediaId, { alt })
        .then((res) => {
          if (res.ok) setMedia((m) => ({ ...m, [mediaId]: res.data }));
          else toast.show(`The cover description wasn't saved: ${res.error}`, "error");
        })
        .catch(() => toast.show("The cover description wasn't saved. Add it under Cover image.", "error"));
    }
    setLayoutOpen(false);
    toast.show("Laid out. Ctrl+Z undoes the changes to the text.", "success");
  }

  function onBack(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (ctrl.hasUnsavedChanges()) {
      e.preventDefault();
      setLeaveOpen(true);
    }
  }

  async function saveAndLeave() {
    setLeaving(true);
    await ctrl.flush();
    setLeaving(false);
    if (!ctrl.hasUnsavedChanges()) {
      setLeaveOpen(false);
      router.push("/admin/articles");
    } else toast.show("Couldn't save your changes. Stay on the page and try again.", "error");
  }

  function onMore(action: MoreAction) {
    if (action === "duplicate") void duplicate();
    else if (action === "restoreArchived") void restoreArchived();
    else setConfirm(action);
  }

  async function runConfirm() {
    const action = confirm;
    if (!action) return;
    if (action === "reload" || action === "overwrite") {
      if (status.kind === "conflict") {
        const current = status.current;
        if (action === "reload") {
          applyArticle(current);
          toast.show("Loaded the latest version", "info");
        } else {
          setInfo((i) => ({ ...infoFrom(current), hasPendingChanges: i.hasPendingChanges || current.hasPendingChanges }));
          ctrl.overwrite(current.version);
        }
      }
      setConfirm(null);
      return;
    }
    setConfirmBusy(true);
    const res =
      action === "unpublish" || action === "archive" ? await withdraw(action) : action === "discard" ? await discard() : await remove();
    setConfirmBusy(false);
    if (!res.ok) {
      toast.show(res.error, "error");
      return;
    }
    setConfirm(null);
    if (action === "unpublish") toast.show("Moved back to drafts", "success");
    if (action === "archive") toast.show("Archived", "success");
    if (action === "discard") toast.show("Unpublished changes discarded", "success");
  }

  function toggleSidebar() {
    if (isDesktop) setDesktopPanel((o) => !o);
    else setDrawer((o) => !o);
  }

  /* ------------------------------ render ------------------------------ */

  const unsaved = status.kind !== "clean" && status.kind !== "saved";
  const committed = isCommitted(info.status);
  const pending = committed && (info.hasPendingChanges || unsaved);
  const confirmCopy = confirm ? confirmCopyFor(confirm, info) : null;

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-40 bg-paper">
        <div className="border-b border-rule-soft">
          <TopBar
            info={info}
            status={status}
            stats={stats}
            pending={pending}
            publishing={publishing}
            sidebarOpen={isDesktop ? desktopPanel : drawer}
            onBack={onBack}
            onSave={() => void manualSave()}
            onPreview={() => void preview()}
            onRevisions={() => setRevisionsOpen(true)}
            onAutoLayout={() => setLayoutOpen(true)}
            onPublish={() => setPublishOpen(true)}
            onUpdate={() => void updateLive()}
            onToggleSidebar={toggleSidebar}
            onMore={onMore}
          />
        </div>
        <div className="border-b border-rule-soft">
          <EditorToolbar editor={editor} />
        </div>
      </header>

      <SaveBanners
        status={status}
        onReload={() => setConfirm("reload")}
        onOverwrite={() => setConfirm("overwrite")}
        onRetry={() => void ctrl.flush()}
      />

      <div className="flex items-start">
        <main className="min-w-0 flex-1 px-5 pb-24 pt-10 sm:px-8 md:pt-16">
          <TitleFields
            title={meta.title}
            excerpt={meta.excerpt}
            titleInvalid={titleInvalid}
            onTitle={(title) => {
              setTitleInvalid(false);
              updateMeta(slugAuto ? { title, slug: slugify(title) } : { title });
            }}
            onExcerpt={(excerpt) => updateMeta({ excerpt })}
            onExitDown={() => editor?.commands.focus("start")}
          />
          {editor ? null : <div aria-hidden className="mx-auto h-40 max-w-[var(--measure)] animate-pulse bg-paper-2/60" />}
          <EditorContent editor={editor} />
          {stats.footnotes.length ? (
            <div className="prose-bsk" aria-label="Notes preview">
              <section className="footnotes">
                <h2 className="label mb-3 text-ink">Notes</h2>
                <ol>
                  {stats.footnotes.map((text, i) => (
                    <li key={i}>{text}</li>
                  ))}
                </ol>
              </section>
            </div>
          ) : null}
        </main>

        <Sidebar
          desktopOpen={desktopPanel}
          drawerOpen={drawer}
          onCloseDrawer={() => setDrawer(false)}
          post={
            <PostPanel
              meta={meta}
              update={updateMeta}
              info={info}
              slugAuto={slugAuto}
              setSlugAuto={setSlugAuto}
              onSlugFocusChange={onSlugFocusChange}
              taxonomy={taxonomy}
              onCreateTag={createTag}
              media={media}
              onMediaPicked={(item) => setMedia((m) => ({ ...m, [item.id]: item }))}
            />
          }
          seo={
            <SeoPanel
              key={resetKey}
              meta={meta}
              update={updateMeta}
              siteUrl={siteUrl}
              bodyText={stats.text}
              media={media}
              onMediaPicked={(item) => setMedia((m) => ({ ...m, [item.id]: item }))}
            />
          }
        />
      </div>

      <EditorBubbleMenu editor={editor} />
      <EditorDialogs editor={editor} />

      <PublishDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        info={info}
        pending={pending}
        blocked={status.kind === "conflict"}
        onPublish={publish}
        onUnpublish={() => withdraw("unpublish")}
      />
      <AutoLayoutDialog
        open={layoutOpen}
        onClose={() => setLayoutOpen(false)}
        editor={editor}
        meta={meta}
        media={media}
        categories={taxonomy.categories}
        onApply={applyLayout}
      />
      <RevisionsDialog open={revisionsOpen} onClose={() => setRevisionsOpen(false)} articleId={id} onRestore={restoreRevision} />

      {confirmCopy ? (
        <ConfirmDialog
          open
          onClose={() => (confirmBusy ? undefined : setConfirm(null))}
          onConfirm={() => void runConfirm()}
          title={confirmCopy.title}
          description={confirmCopy.description}
          confirmLabel={confirmCopy.label}
          tone={confirmCopy.tone}
          loading={confirmBusy}
        />
      ) : null}

      <Dialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Unsaved changes"
        description="Your latest edits haven't reached the server yet."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setLeaveOpen(false)} disabled={leaving}>
              Stay
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                // Nothing is saved on the way out, and the server copy comes back if you return.
                ctrl.discardPending();
                reloadOnShow.current = true;
                setLeaveOpen(false);
                router.push("/admin/articles");
              }}
              disabled={leaving}
            >
              Leave without saving
            </Button>
            <Button variant="primary" onClick={() => void saveAndLeave()} loading={leaving}>
              Save and leave
            </Button>
          </>
        }
      />
    </div>
  );
}

function confirmCopyFor(
  kind: ConfirmKind,
  info: ArticleInfo,
): { title: string; description: string; label: string; tone: "danger" | "primary" } {
  switch (kind) {
    case "unpublish":
      return info.status === "scheduled"
        ? {
            title: "Unschedule this article?",
            description: "It goes back to drafts and will not be published automatically.",
            label: "Unschedule",
            tone: "danger",
          }
        : {
            title: "Unpublish this article?",
            description: "Readers will no longer be able to see it. It goes back to drafts with your latest edits.",
            label: "Unpublish",
            tone: "danger",
          };
    case "archive":
      return {
        title: "Archive this article?",
        description: "It is removed from the site (if live) and moved to the archive. You can restore it to drafts later.",
        label: "Archive",
        tone: "danger",
      };
    case "discard":
      return {
        title: "Discard unpublished changes?",
        description:
          "The editor goes back to the live version and edits made since the last update are thrown away. Earlier saved versions stay in History.",
        label: "Discard changes",
        tone: "danger",
      };
    case "delete":
      return {
        title: "Delete this article?",
        description: "The article, its history and its address are permanently removed. This cannot be undone.",
        label: "Delete permanently",
        tone: "danger",
      };
    case "reload":
      return {
        title: "Load the latest version?",
        description: "Your edits in this tab that haven't been saved will be replaced by the version saved elsewhere.",
        label: "Discard mine and reload",
        tone: "danger",
      };
    case "overwrite":
      return {
        title: "Overwrite the other version?",
        description: "The version saved in another tab or device will be replaced by what you see here. It may still be found in History.",
        label: "Overwrite",
        tone: "danger",
      };
  }
}
