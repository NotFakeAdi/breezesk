# BreezeSK

A personal digital magazine and publishing platform: markets and technical analysis, philosophy, research, discoveries, perspectives and a working journal. It has a public editorial site and a private CMS for running it without touching code.

- **Public site:** an editorial homepage you configure, article pages for long reading, category, tag and archive pages, search, RSS, sitemap and structured data.
- **Private CMS (`/admin`):** a Tiptap 3 editor with autosave, revisions, scheduling and preview. Also a media library, categories and tags, homepage and navigation settings, analytics, and account security.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for conventions and design decisions.

---

## Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16.4 (App Router, Cache Components / Partial Prerendering) |
| Language | TypeScript 6 (strict) |
| Styling | Tailwind CSS 4, design tokens in `app/globals.css` |
| Type | Schibsted Grotesk · Newsreader · IBM Plex Mono, self-hosted via `next/font` |
| Animation | Motion |
| Database | PostgreSQL, Drizzle ORM, SQL migrations in `drizzle/` |
| Editor | Tiptap 3, stored as structured JSON |
| Media | Vercel Blob (or Cloudflare R2) with direct browser uploads; local disk in development |
| Auth | Database sessions, scrypt password hashing, login throttling |
| Tests | Vitest (unit tests and Postgres integration tests) |
| Hosting | Vercel |

### Why Drizzle rather than Prisma
- **Plain-SQL migrations.** They run against any Postgres with no shadow database.
- **Native full-text search.** Drizzle supports Postgres generated `tsvector` columns and GIN indexes; Prisma's migration tooling would keep trying to drop them.
- **No code generation step and no engine binary.** Drizzle is fully type-safe and stays light on serverless.

---

## Getting started (local)

Requirements: Node.js 22.12+ (24 recommended) and npm. Docker and a system Postgres are **not** needed.

```bash
npm install
cp .env.example .env.local          # then set AUTH_SECRET (see the comment in the file)

npm run db:start                    # terminal 1: a real PostgreSQL 18 on 127.0.0.1:54329
npm run db:migrate                  # terminal 2: create tables
npm run db:seed                     # default categories, navigation and homepage layout
npm run admin:create                # create your admin account (interactive, hidden password)
npm run dev                         # http://localhost:3000  ·  CMS at /admin
```

`npm run db:start` runs Postgres from the `embedded-postgres` npm package. Data is stored in `~/.breezesk-data/postgres`, outside the project folder so OneDrive never syncs live database files. It also creates a `breezesk_test` database for the integration tests.

Optional sample content for reviewing the layout locally:

```bash
npm run db:seed -- --demo          # 18 sample articles (3 per section) + generated images, tagged "sample"
npm run db:seed -- --remove-demo   # remove them again
```

Sample articles are clearly labelled, and demo mode refuses to run against a non-local database unless you add `--allow-remote` (see docs/DEPLOY.md). Each sample can also be deleted from the admin panel.

---

## Environment variables

Every variable is documented in [`.env.example`](.env.example). The important ones:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string. In production, use a pooled URL with SSL. |
| `AUTH_SECRET` | 32+ random characters. Keys network-address hashes, trusted-device cookies and local upload URLs. Optional in production: if unset, the server generates one on first boot and stores it in the database. |
| `NEXT_PUBLIC_SITE_URL` | Canonical public URL, used for SEO, RSS and the sitemap. |
| `NEXT_PUBLIC_SITE_TIMEZONE` | Time zone used to display dates. |
| `STORAGE_DRIVER` | `local` (development), `blob` (Vercel Blob, recommended) or `s3` (R2). |
| `BLOB_READ_WRITE_TOKEN` | Added automatically when a Blob store is connected. |
| `S3_*` | Only for R2: endpoint, bucket, keys and public URL. |
| `CRON_SECRET` | Optional. Enables and protects the cron endpoint; scheduled posts go live without it. |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Optional. Turn on the Spotify "now playing" widget; connect your account under Settings → Social → Spotify. Setup: [`docs/DEPLOY.md`](docs/DEPLOY.md#spotify-now-playing-optional). `SPOTIFY_REFRESH_TOKEN` optionally overrides the stored token. |

---

## Database

- Schema: `db/schema.ts`. Migrations: `drizzle/`.
- After changing the schema, run `npm run db:generate` to create a new SQL migration. Review it, commit it, then run `npm run db:migrate`.
- `npm run db:studio` opens Drizzle Studio for browsing data.

---

## Admin accounts

There is **no public registration**. The only way to create an administrator is the CLI:

```bash
npm run admin:create                 # first admin (refuses if one already exists)
npm run admin:create -- --reset      # reset a password; signs out all sessions
```

For production, run it once from your machine with `DATABASE_URL` pointing at the production database.

---

## Deployment (Vercel + Neon Postgres + Vercel Blob)

Step-by-step checklist: [`docs/DEPLOY.md`](docs/DEPLOY.md).

1. **Database.** Create a Postgres database (Neon, Vercel Postgres or Supabase) and copy its *pooled* connection string.
2. **Storage.** Create a Cloudflare R2 bucket:
   - Enable public access through a custom domain (recommended) or the `r2.dev` URL.
   - Create an API token with *Object Read & Write* on that bucket.
   - Add a CORS rule so the browser can upload directly:
     ```json
     [{ "AllowedOrigins": ["https://your-domain.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
     ```
3. **Vercel.** Import the GitHub repo and set all variables from `.env.example`, with `STORAGE_DRIVER=s3` and `NEXT_PUBLIC_SITE_URL` set to your domain.
   - `vercel.json` sets the build command to `npm run vercel-build`, which runs migrations and then `next build`.
   - The build prerenders pages from the database, so `DATABASE_URL` must also be available to the build.
4. **Bootstrap.** Run `npm run db:seed` and `npm run admin:create` once against the production database (see [`docs/DEPLOY.md`](docs/DEPLOY.md) for the exact commands).

### Recommended platform settings
These live in Cloudflare and Vercel rather than in code:

- **R2 lifecycle rule for `incoming/`.** Uploads land in `incoming/<id>` first. They are re-encoded (which strips EXIF/GPS) and moved to `media/` within seconds, and the daily cron removes abandoned ones. Still, add an R2 lifecycle rule that deletes objects under `incoming/` after 1 day. If you can, also block `/incoming/*` on the public media domain (Cloudflare WAF rule), so unprocessed originals are never publicly reachable.
- **Deleted images can stay cached.** Processed images are served with long-lived, immutable caching. After deleting an image from the library it may stay in browser and CDN caches for a while. To remove it everywhere at once, purge its URL in the Cloudflare dashboard.
- **Rate-limit the analytics beacon.** `/api/v` only accepts same-origin requests and caps new referrer hosts at 500 a day. A Vercel Firewall rate-limit rule (for example 60 requests per minute per IP on `/api/v`) also stops scripted view inflation.
- **Client IPs.** Login throttling trusts the `x-real-ip` / `x-forwarded-for` headers, which Vercel sets. If you deploy behind a different proxy, make sure it overwrites those headers.
- **HSTS preload.** Production sends `Strict-Transport-Security` with `includeSubDomains; preload`. Make sure every subdomain serves HTTPS before submitting the domain to the preload list.

### Scheduled publishing
- Readers see a scheduled article as soon as its publish time has passed: visibility is checked in SQL with `published_at <= now()`.
- Public pages refresh in the background every 5 minutes, so a scheduled post appears within about 5 minutes with no extra setup.
- `GET /api/cron/publish` (header `Authorization: Bearer $CRON_SECRET`) marks due posts as published, clears caches immediately, and removes abandoned uploads and expired sessions.
- `vercel.json` registers it as a daily Vercel Cron job, which is the Hobby plan limit. On Pro you can raise the frequency (for example `*/5 * * * *`), or point any external scheduler at the endpoint.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server (Turbopack). |
| `npm run build` / `npm start` | Production build / serve. |
| `npm run lint` · `npm run typecheck` · `npm test` | ESLint, TypeScript, Vitest. `npm run check` runs all three. |
| `npm run db:start` | Local PostgreSQL. |
| `npm run db:generate` · `db:migrate` · `db:studio` · `db:seed` | Database tooling. |
| `npm run admin:create` | Create or reset the administrator. |

---

## GitHub workflow

- `main` is always deployable. Work on short-lived branches and open a PR.
- CI (`.github/workflows/ci.yml`) runs on every push and PR: lint → typecheck → unit and integration tests against a Postgres service → migrate → seed → production build.
- Never commit `.env*` files except `.env.example`. Secrets live in Vercel and GitHub settings.

---

## Architecture overview

```
app/(site)/        public magazine: home, articles, category, tag, archive, search, about, preview
app/admin/         login, CMS shell (dashboard, content, taxonomy, media, website, system), editor
app/api/           analytics beacon (/api/v), cron (/api/cron/publish), local uploads
lib/articles/      article lifecycle: drafts, working copies, publish/schedule, revisions, concurrency
lib/public/        cached read model for the public site
lib/content/       content schema, sanitiser, text/TOC utilities, embeds, charts
lib/auth/          sessions, password hashing, throttling, guards
lib/media/         upload pipeline (verify → re-encode → strip metadata → store)
components/        site, content renderer, admin UI kit, editor
```

### Security summary
- **Authorisation on the server.** Every admin page, Server Action and admin route handler checks the session against the database. The `proxy.ts` redirect is only a convenience.
- **Sessions.** Tokens are 256-bit random values; only their SHA-256 hashes are stored. Cookies are `__Host-` prefixed, httpOnly, Secure and SameSite=Lax, with a 30-day sliding expiry.
- **Passwords.** Hashed with scrypt (N=2¹⁵, r=8, p=3). Comparisons run in constant time, and a dummy hash is checked for unknown users so login timing gives nothing away.
- **Login throttling.** Stored in the database and race-proof: each attempt is reserved under advisory locks before any password hashing.
  - Over 15 minutes: 5 failures per email per network, 20 per network, and 50 per email overall.
  - Networks are IPv4 addresses or IPv6 /64 prefixes, and are stored only as HMAC hashes.
  - A trusted-device cookie exempts browsers you've signed in on before from the per-email limit, so strangers can't lock the owner out.
- **Rich text.** Editor JSON is sanitised against an allow-list on save, and rendered by an allow-list React renderer. HTML is never injected, and every URL is checked again before rendering.
- **Uploads.**
  - Type and size are locked into the presigned URL.
  - The server re-reads the actual bytes with sharp and re-encodes them, which strips EXIF and GPS data.
  - SVG is rejected.
- **Headers and CSRF.**
  - A CSP is set, along with HSTS, `X-Frame-Options: DENY`, `nosniff` and a Referrer-Policy.
  - Server Actions are protected by Next.js origin checks.
- **Analytics.** Counts are aggregated per day. The beacon uses no cookies and stores no IP addresses or user agents.
