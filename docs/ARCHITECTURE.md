# BreezeSK — Architecture & Conventions

This is the working reference for anyone (human or agent) changing the code.

## Stack

| Area | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.4 App Router, **Cache Components** (`cacheComponents: true`, `partialPrefetching: true`) | Read `node_modules/next/dist/docs/` — APIs differ from older Next versions. |
| Language | TypeScript 6 (strict) | TS 7 is not yet supported by typescript-eslint. |
| Styling | Tailwind CSS 4 (tokens in `app/globals.css`) | No component library. |
| Motion | `motion` (`motion/react`) | Small, purposeful, respects reduced motion. |
| Database | PostgreSQL + Drizzle ORM (`pg` driver) | Schema: `db/schema.ts`. Migrations: `drizzle/`. |
| Editor | Tiptap 3 | Content stored as Tiptap JSON (`jsonb`). |
| Storage | Cloudflare R2 (S3 API) / local disk in dev | `lib/storage`. |
| Auth | Custom DB sessions (scrypt, hashed tokens) | `lib/auth`. |

## Directory map

```
app/
  (site)/                Public magazine (shared header/footer layout)
  admin/
    login/               Sign-in (public)
    (cms)/               CMS shell: dashboard, lists, taxonomy, media, settings
    (editor)/            Full-screen article editor
  api/                   Route handlers (uploads, analytics beacon, cron)
  media/[...key]/        Serves local-driver images in development
components/
  admin/ui.tsx           Admin UI kit (Button, Input, Field, Dialog, ConfirmDialog, Badge, Panel, PageHeader, …)
  admin/toast.tsx        useToast()
  content/               Public renderer for article JSON
  site/                  Public site components
  editor/                Tiptap editor
db/                      Drizzle schema + client (`db()`)
lib/
  articles/              schema.ts (client-safe types), service.ts (server), actions.ts (Server Actions)
  auth/                  session, password, rate limit, guards (dal.ts), login actions
  content/               types, sanitiser, text extraction, TOC, embeds
  homepage/              Homepage section schemas
  media/                 Upload pipeline service + actions + browser upload helper
  settings/              Website settings schemas + cached reader
  storage/               R2 / local storage drivers
  cache.ts, revalidate.ts  Cache tags and invalidation helpers
scripts/                 db:start, db:migrate, admin:create, seed
```

## Rules of the road

### Server/client boundaries
- Server Components by default. Add `"use client"` only for interactivity.
- Files that touch the DB or secrets start with `import "server-only"`.
- `lib/*/schema.ts` files are client-safe (zod + types only).

### Cache Components (important)
- Any async I/O (DB queries), `cookies()`, `headers()`, `params`, `searchParams` must be either inside a `"use cache"` function/component **or** rendered under a `<Suspense>` boundary. Otherwise the build fails with "uncached data accessed outside Suspense".
- `loading.tsx` is a Suspense boundary for its `page.tsx` but **not** for the sibling `layout.tsx`; layouts must wrap dynamic parts in their own `<Suspense>`.
- Never call `cookies()`/`headers()` inside `"use cache"`.
- `Date.now()`/`new Date()`/`Math.random()` outside a cache scope during render must come after `await connection()` (from `next/server`) inside Suspense. Prefer formatting dates passed in as data.
- Route segment configs `dynamic`, `revalidate`, `fetchCache`, `runtime`, `dynamicParams` are **forbidden**.
- `generateStaticParams` must return at least one item.
- Public data functions use `"use cache"` + `cacheLife("editorial")` + `cacheTag(TAGS.…)`.
- Admin mutations invalidate with `invalidate([...])` / `invalidateArticle(id)` from `lib/revalidate.ts` (uses `updateTag` in Server Actions).
- `params` and `searchParams` are Promises. Use the global `PageProps<"/route">` / `LayoutProps<"/route">` types (no import).

### Security
- **Every** admin page calls `requireAdminPage()`; **every** admin Server Action calls `requireAdmin()` first; admin route handlers check `getCurrentSession()`. The proxy is only a convenience redirect.
- Validate all action input with zod. Return `{ ok: true, data } | { ok: false, error }` — never throw raw errors to the client.
- Never render user HTML. Article content goes through `normalizeDoc()` on save and the allow-listed renderer on display. No `dangerouslySetInnerHTML` except JSON-LD (escaped).
- No secrets in client bundles; only `NEXT_PUBLIC_*` env vars reach the browser.

### UI
- Admin: use `components/admin/ui.tsx`. Square corners, 1px borders (`border-rule-soft`, `border-ink`), no shadows except toasts/menus, no gradients.
- Type utilities: `headline` (Newsreader display), `label` (small caps grotesk), `meta` (mono metadata), `font-serif`, `font-sans`, `font-mono`.
- Colours: `bg-paper`, `bg-paper-2`, `text-ink`, `text-ink-2`, `text-muted`, `border-rule`, `border-rule-soft`, `text-accent`, `text-danger`, `text-success`.
- Every destructive action uses `ConfirmDialog`. Every async action shows pending state and success/error feedback (`useToast`).
- Empty, loading and error states are designed, not afterthoughts.

## Article lifecycle

See `lib/articles/service.ts` header. Summary:
- **draft / archived** — editor saves write the row directly.
- **published / scheduled** — editor saves go to `working_copy`; "Update" applies them. Readers never see unpublished edits.
- **Visibility**: `status IN (published, scheduled) AND published_at <= now()` (`publicArticleWhere()`), so scheduled posts go live on time even if the cron is late.
- **Concurrency**: each save sends `baseVersion`; mismatches return `code: "conflict"` with the current server copy.
- **Revisions**: on manual save, publish/update, restore, and at most every 10 minutes of autosave (50 autosave revisions kept).

## Scheduled publishing

1. Visibility is time-based in SQL (see above) — correctness never depends on a job running.
2. Public caches use the `editorial` cache life (revalidate every 5 minutes), so a scheduled article appears within ~5 minutes of its time with no extra infrastructure.
3. `GET /api/cron/publish` (Bearer `CRON_SECRET`) flips due `scheduled` rows to `published` and purges caches immediately. `vercel.json` registers it as a Vercel Cron job.
