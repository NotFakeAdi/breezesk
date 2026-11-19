# Deploying BreezeSK

The production setup is entirely inside Vercel:
- **Hosting:** Vercel, deploying automatically on every push to `main`.
- **Database:** Neon Postgres, added from Vercel's Storage tab.
- **Images:** Vercel Blob. Vercel injects its key automatically; there is no separate account.

Cloudflare R2 is still supported as an alternative (see the end), but it isn't needed.

---

## 1. Vercel project
Go to **vercel.com/new**, sign in with GitHub and **Import** `NotFakeAdi/breezesk`.
- The framework preset (Next.js) is detected automatically.
- `vercel.json` already sets:
  - the build command (`npm run vercel-build`, which runs migrations and then builds);
  - the function region (Singapore, `sin1`);
  - a daily cron job.

> **Commit author:** on the Hobby plan, Vercel only builds commits whose author belongs to your Vercel account. This repo commits as `NotFakeAdi`; keep it that way.

## 2. Database (Neon)
**Storage → Create Database → Neon**, region Singapore, connected to Production (and Preview).
- This adds `DATABASE_URL`.
- The first time, Vercel asks you to accept Neon's marketplace terms.

## 3. Images (Vercel Blob)
**Storage → Create Database → Blob**, public access, region Singapore, connected to Production (and Preview).
- This adds `BLOB_READ_WRITE_TOKEN`.
- Uploads go straight from the browser to Blob with a short-lived token limited to one file, type and size.
- Unprocessed originals expire after one day by themselves.

## 4. Environment variables (Settings → Environment Variables, Production)

| Name | Value |
|---|---|
| `DATABASE_URL` | added by step 2 |
| `BLOB_READ_WRITE_TOKEN` | added by step 3 |
| `STORAGE_DRIVER` | `blob` |
| `NEXT_PUBLIC_SITE_URL` | `https://YOUR-SITE.vercel.app` (or your domain), no trailing slash |
| `NEXT_PUBLIC_SITE_TIMEZONE` | e.g. `Asia/Kolkata` |
| `AUTH_SECRET` | *Optional.* If unset, the server generates one on first boot and stores it in the database (`app_secrets`). |
| `CRON_SECRET` | *Optional.* 32+ characters; enables the daily `/api/cron/publish` job. Scheduled posts go live on time without it. |

To set either secret from a local, git-ignored `.env.vercel.local` file, sign in to the CLI, link the project, then run:

```powershell
node scripts/vercel-env-push.mjs
```

The script:
- sends only allow-listed names;
- passes values on stdin, never on the command line;
- stores them as sensitive Production variables.

## 5. Deploy
Push to `main`, or use **Deployments → Redeploy**. The build applies migrations, then prerenders the site.

## 6. Bootstrap (once)

```powershell
.\.tools\node_modules\.bin\vercel.cmd env pull .env.production.local --environment production
npm.cmd run db:seed -- --env-file=.env.production.local
npm.cmd run admin:create -- --env-file=.env.production.local
Remove-Item .env.production.local
```

With `--env-file` (or `ENV_FILE`), the scripts load only that file and print the database host they're using. `npm.cmd` avoids PowerShell's script-execution policy, which blocks `npm.ps1` on some machines.
- `db:seed` creates the default categories, navigation and homepage layout. It adds no sample content unless asked.
- Optional: `npm.cmd run db:seed -- --demo --allow-remote --env-file=.env.production.local` loads 18 labelled sample articles to preview the design; delete them from the admin panel or with `--remove-demo --allow-remote`.
- `admin:create` asks for your password with typing hidden.

## 7. Check
- `/` shows the magazine.
- `/admin` signs in.
- **Media → Upload images** works, and the image displays.

### Custom domain later
1. Add it in **Settings → Domains**.
2. Update `NEXT_PUBLIC_SITE_URL`.
3. Redeploy. `NEXT_PUBLIC_*` values are baked in at build time.

---

## Alternative: Cloudflare R2 instead of Blob
Set `STORAGE_DRIVER=s3` and fill in the five `S3_*` values in `.env.vercel.local` (endpoint, bucket, access key, secret key, public URL). Then run `node scripts/vercel-env-push.mjs`.

In the bucket:
- Add a CORS rule allowing `PUT` from your site origin with header `content-type`.
- Add a lifecycle rule deleting `incoming/` after 1 day.
