"use client";

/* eslint-disable @next/next/no-img-element -- admin thumbnails are plain <img> for instant previews */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useId, useRef, useState, useTransition } from "react";
import { listMediaAction } from "@/lib/media/actions";
import type { MediaItem } from "@/lib/media/service";
import { ACCEPTED_IMAGE_TYPES, uploadImage } from "@/lib/media/upload-client";
import { cn, formatBytes, formatNumber, plural } from "../format";
import { useToast } from "../toast";
import { Badge, Button, Input, Spinner } from "../ui";
import { MediaDetailDialog } from "./media-detail";

const PAGE = 40;
const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = new Set(ACCEPTED_IMAGE_TYPES.split(","));
const CONCURRENCY = 2;

type Upload = {
  key: string;
  name: string;
  size: number;
  progress: number;
  phase: "queued" | "uploading" | "processing" | "done" | "error";
  error?: string;
};

/**
 * Media library: search, responsive grid, "Load more", multi-file upload
 * (button or drop anywhere on the page) with per-file progress, and a
 * detail dialog for editing alt text, caption and credit.
 */
export function MediaLibrary({
  initialItems,
  initialTotal,
  missingAlt: missingAltProp,
}: {
  initialItems: MediaItem[];
  initialTotal: number;
  missingAlt: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadButtonRef = useRef<HTMLButtonElement>(null);
  const requestId = useRef(0);

  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [missingAlt, setMissingAlt] = useState(missingAltProp);
  const [seenMissing, setSeenMissing] = useState(missingAltProp);
  if (missingAltProp !== seenMissing) {
    setSeenMissing(missingAltProp);
    setMissingAlt(missingAltProp);
  }
  const [loading, startLoading] = useTransition();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [dragging, setDragging] = useState(false);

  const load = useCallback(
    (q: string, offset: number) => {
      const req = ++requestId.current;
      startLoading(async () => {
        const res = await listMediaAction({ query: q || undefined, offset, limit: PAGE });
        if (req !== requestId.current) return;
        if (!res.ok) {
          toast.show(res.error, "error");
          return;
        }
        setActiveQuery(q);
        setTotal(res.data.total);
        setItems((prev) => (offset ? [...prev, ...res.data.items.filter((n) => !prev.some((p) => p.id === n.id))] : res.data.items));
      });
    },
    [toast],
  );

  // Debounced search.
  useEffect(() => {
    const q = query.trim();
    if (q === activeQuery) return;
    const t = setTimeout(() => load(q, 0), 300);
    return () => clearTimeout(t);
  }, [query, activeQuery, load]);

  // Arriving from "Upload images" (dashboard): focus the upload button.
  useEffect(() => {
    if (window.location.hash === "#upload") uploadButtonRef.current?.focus();
  }, []);

  const patchUpload = (key: string, patch: Partial<Upload>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  async function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;
    const batch: (Upload & { file: File })[] = files.map((file, i) => {
      const key = `${Date.now()}-${i}-${file.name}`;
      const error = !ACCEPTED.has(file.type)
        ? "Not a supported image. Use JPEG, PNG, WebP, AVIF or GIF."
        : file.size > MAX_BYTES
          ? "Larger than 25 MB."
          : file.size === 0
            ? "The file is empty."
            : undefined;
      return { key, file, name: file.name, size: file.size, progress: 0, phase: error ? "error" : "queued", error };
    });
    setUploads((u) => [...u.filter((x) => x.phase !== "done"), ...batch.map(({ file: _file, ...rest }) => rest)]);

    const queue = batch.filter((b) => b.phase === "queued");
    let done = 0;
    let failed = batch.length - queue.length;
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { key, file } = next;
        patchUpload(key, { phase: "uploading" });
        try {
          const item = await uploadImage(file, (p) => patchUpload(key, { progress: p, phase: p >= 1 ? "processing" : "uploading" }));
          patchUpload(key, { phase: "done", progress: 1 });
          done++;
          setItems((prev) => [item, ...prev]);
          setTotal((t) => t + 1);
          if (!item.alt.trim()) setMissingAlt((n) => n + 1);
        } catch (err) {
          failed++;
          patchUpload(key, { phase: "error", error: err instanceof Error ? err.message : "Upload failed." });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));

    if (done) toast.show(`${plural(done, "image")} uploaded${failed ? `, ${failed} failed` : ""}`, failed ? "info" : "success");
    else if (failed) toast.show(failed === 1 ? "The upload failed." : `${failed} uploads failed.`, "error");
    if (done) router.refresh();
  }

  // Drop anywhere on the page (disabled while a dialog is open).
  const onDropFiles = useEffectEvent((files: FileList) => void handleFiles(files));
  const dropEnabled = !selected;
  useEffect(() => {
    if (!dropEnabled) return;
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (e.dataTransfer?.files.length) onDropFiles(e.dataTransfer.files);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      setDragging(false);
    };
  }, [dropEnabled]);

  const activeUploads = uploads.filter((u) => u.phase === "queued" || u.phase === "uploading" || u.phase === "processing").length;
  const searching = !!activeQuery;

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="min-w-0 flex-1 md:max-w-md">
          <label htmlFor={`${id}-q`} className="meta mb-1 block">
            Search
          </label>
          <Input
            id={`${id}-q`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filename, alt text or caption"
            maxLength={100}
            autoComplete="off"
          />
        </div>
        <div className="flex items-center gap-3 md:ml-auto">
          <span className="meta" aria-live="polite">
            {loading ? "Searching…" : searching ? `${plural(total, "result")}` : plural(total, "image")}
          </span>
          <Button ref={uploadButtonRef} id="upload" variant="primary" onClick={() => fileRef.current?.click()}>
            <span aria-hidden>↑</span> Upload images
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES}
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      <p className="mt-3 text-[0.8125rem] text-muted">
        Drop images anywhere on this page to upload. JPEG, PNG, WebP, AVIF or GIF, up to 25 MB each. Location and camera data are
        stripped on upload.
      </p>

      {missingAlt > 0 ? (
        <p className="mt-4 border-l-2 border-accent pl-3 text-[0.8125rem] leading-snug text-ink-2">
          {plural(missingAlt, "image")} {missingAlt === 1 ? "has" : "have"} no alt text (marked below). Open {missingAlt === 1 ? "it" : "each"} to
          describe what it shows.
        </p>
      ) : null}

      {/* Upload queue */}
      {uploads.length ? (
        <section aria-label="Uploads" className="mt-6 border border-ink">
          <div className="flex items-center justify-between border-b border-rule-soft px-4 py-2.5">
            <h2 className="label text-ink" aria-live="polite">
              {activeUploads ? `Uploading ${plural(activeUploads, "image")}…` : "Uploads finished"}
            </h2>
            {!activeUploads ? (
              <button type="button" className="label text-muted hover:text-ink" onClick={() => setUploads([])}>
                Dismiss
              </button>
            ) : null}
          </div>
          <ul className="divide-y divide-rule-soft">
            {uploads.map((u) => (
              <li key={u.key} className="px-4 py-2.5">
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-5 shrink-0 text-center" aria-hidden>
                    {u.phase === "done" ? "✓" : u.phase === "error" ? "!" : <Spinner />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ink">{u.name}</span>
                  <span className={cn("meta shrink-0 normal-case", u.phase === "error" && "text-danger")}>
                    {u.phase === "queued"
                      ? "Waiting"
                      : u.phase === "uploading"
                        ? `${Math.round(u.progress * 100)}%`
                        : u.phase === "processing"
                          ? "Processing"
                          : u.phase === "done"
                            ? `Done · ${formatBytes(u.size)}`
                            : "Failed"}
                  </span>
                </div>
                {u.phase === "uploading" || u.phase === "processing" ? (
                  <div
                    className="ml-8 mt-1.5 h-[2px] bg-paper-2"
                    role="progressbar"
                    aria-label={`Uploading ${u.name}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(u.progress * 100)}
                  >
                    <div className={cn("h-full bg-ink transition-[width]", u.phase === "processing" && "animate-pulse")} style={{ width: `${u.progress * 100}%` }} />
                  </div>
                ) : null}
                {u.error ? <p className="ml-8 mt-1 text-[0.8125rem] text-danger">{u.error}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Grid */}
      <div className={cn("mt-8 transition-opacity", loading && "opacity-50")} aria-busy={loading || undefined}>
        {items.length === 0 && !loading ? (
          searching ? (
            <div className="border border-dashed border-rule-soft px-6 py-14 text-center">
              <p className="headline text-xl">No images match “{activeQuery}”</p>
              <p className="mt-2 text-sm text-muted">Search looks at filenames, alt text and captions.</p>
              <div className="mt-5">
                <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center border border-dashed border-rule-soft px-6 py-20 text-center">
              <p className="headline text-2xl">The library is empty</p>
              <p className="mt-2 max-w-md text-sm text-muted">
                Upload photographs, charts and illustrations once, then reuse them across articles. Drag files onto this page or choose
                them from your computer.
              </p>
              <div className="mt-6">
                <Button variant="primary" onClick={() => fileRef.current?.click()}>
                  Upload images
                </Button>
              </div>
            </div>
          )
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {items.map((item) => {
              const noAlt = !item.alt.trim();
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="group block w-full text-left focus-visible:outline-offset-4"
                    aria-haspopup="dialog"
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden border border-transparent bg-paper-2 transition-colors group-hover:border-ink">
                      <img src={item.url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                      {noAlt ? (
                        <span className="absolute left-2 top-2">
                          <Badge tone="warning" className="bg-paper">
                            No alt
                          </Badge>
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-2 block truncate text-[0.8125rem] text-ink group-hover:underline group-hover:underline-offset-4">
                      {item.filename}
                    </span>
                    <span className="meta block">
                      {item.width && item.height ? `${item.width}×${item.height}` : "—"} · {formatBytes(item.sizeBytes)}
                      {noAlt ? <span className="sr-only">, no alt text</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {items.length < total ? (
          <div className="mt-10 flex flex-col items-center gap-2">
            <Button variant="secondary" onClick={() => load(activeQuery, items.length)} loading={loading}>
              Load more
            </Button>
            <span className="meta">
              Showing {formatNumber(items.length)} of {formatNumber(total)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Drop overlay */}
      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-paper/90 p-6" aria-hidden>
          <div className="flex size-full flex-col items-center justify-center border-2 border-dashed border-ink text-center">
            <p className="headline text-4xl md:text-6xl">Drop to upload</p>
            <p className="meta mt-4">JPEG, PNG, WebP, AVIF or GIF · up to 25 MB each</p>
          </div>
        </div>
      ) : null}

      {selected ? (
        <MediaDetailDialog
          key={selected.id}
          item={selected}
          onClose={() => setSelected(null)}
          onUpdated={(updated) => {
            setItems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            const before = !selected.alt.trim();
            const after = !updated.alt.trim();
            if (before !== after) setMissingAlt((n) => Math.max(0, n + (after ? 1 : -1)));
            setSelected(updated);
            router.refresh();
          }}
          onDeleted={(removed) => {
            setItems((prev) => prev.filter((p) => p.id !== removed.id));
            setTotal((t) => Math.max(0, t - 1));
            if (!removed.alt.trim()) setMissingAlt((n) => Math.max(0, n - 1));
            setSelected(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
