# Deploying BreezeSK

About 20 minutes the first time. Steps 1–3 happen in your own accounts (Vercel, Cloudflare); steps 4–6 are a few commands.

You'll end up with:
- the site on Vercel, deployed automatically on every push to `main`;
- a Neon Postgres database, created from inside Vercel;
- images in a Cloudflare R2 bucket with a public URL.

---

## 1. Vercel project and database

1. Go to **vercel.com/new**, sign in with GitHub, and **Import** the `NotFakeAdi/breezesk` repository.
   - Framework preset: **Next.js** (detected automatically). Leave the build command alone: `vercel.json` sets it to `npm run vercel-build`, which runs migrations, then builds.
   - **Don't click Deploy yet**, or let the first deploy fail. It needs the variables below.
2. In the project, open **Storage → Create Database → Neon (Postgres)**.
   - Choose the region closest to you (for India, Singapore `ap-southeast-1`).
   - Connect it to the project for **Production** and **Preview**. This adds `DATABASE_URL` automatically.
3. Optional but recommended: **Settings → Functions → Region**. Pick the same region as the database.

## 2. Cloudflare R2 (image storage)

1. Cloudflare dashboard → **R2** → **Create bucket**, named for example `breezesk-media`.
2. Make it public: bucket → **Settings → Public access**.
   - Either connect a **custom domain** (recommended, e.g. `media.yourdomain.com`),
   - or enable the **r2.dev subdomain**.
   - Note the public URL. It is `S3_PUBLIC_URL`.
3. **R2 → Manage API tokens → Create API token**: permission *Object Read & Write*, applied to this bucket only.
   - Note the **Access Key ID** and **Secret Access Key**.
   - Note the endpoint, `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
4. Bucket → **Settings → CORS policy**, so the browser can upload directly. Replace the origin with your site URL:
   ```json
   [{ "AllowedOrigins": ["https://YOUR-SITE.vercel.app"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
   ```
5. Bucket → **Settings → Object lifecycle rules**: delete objects with prefix `incoming/` after **1 day**.

## 3. Environment variables (Vercel → Settings → Environment Variables)

Add these for **Production** (and Preview if you use preview deployments):

| Name | Value |
|---|---|
| `AUTH_SECRET` | from `.env.vercel.local` (generated locally, git-ignored) |
| `CRON_SECRET` | from `.env.vercel.local` |
| `NEXT_PUBLIC_SITE_URL` | `https://YOUR-SITE.vercel.app` (or your domain), no trailing slash |
| `NEXT_PUBLIC_SITE_TIMEZONE` | e.g. `Asia/Kolkata` |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| `S3_REGION` | `auto` |
| `S3_BUCKET` | your bucket name |
| `S3_ACCESS_KEY_ID` | from the R2 token |
| `S3_SECRET_ACCESS_KEY` | from the R2 token |
| `S3_PUBLIC_URL` | the bucket's public URL, no trailing slash |

`DATABASE_URL` is already there from step 1.

## 4. Deploy

Deployments → **Redeploy**, or push any commit to `main`. The build:
- applies the database migrations;
- prerenders the site.

## 5. Bootstrap the production database (once, from this computer)

The commands need the production `DATABASE_URL` in your local environment. The easiest way is the Vercel CLI:

```bash
npx vercel login
npx vercel link                                  # pick the breezesk project
npx vercel env pull .env.production.local --environment=production
```

Then point the scripts at that file with `ENV_FILE`. When it is set, they load *only* that file, and each script prints the database host it is using. In PowerShell:

```powershell
$env:ENV_FILE=".env.production.local"; npm run db:seed; npm run admin:create; Remove-Item Env:ENV_FILE
```

- `db:seed` creates the default categories, navigation and homepage layout. It never adds sample content, and `--demo` refuses to run against a non-local database.
- `admin:create` creates **your** admin account (interactive; the password is hidden).

Delete `.env.production.local` and `.env.vercel.local` afterwards.

## 6. Check

- `https://YOUR-SITE/` shows the magazine (with "The first issue is being written" until you publish).
- `https://YOUR-SITE/admin` → sign in → upload an image in **Media**. If the upload fails, the R2 CORS rule is usually the cause.
- Write and publish a first article.

### Custom domain later
1. Add the domain under Vercel → **Settings → Domains**.
2. Update `NEXT_PUBLIC_SITE_URL` and the R2 CORS origin.
3. Redeploy. `NEXT_PUBLIC_*` values are baked in at build time.
