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

## Spotify now playing (optional)
Shows what you're listening to (or last played) on the public site. Without the two variables below the feature stays off and nothing is shown.

1. **Spotify app.** In the [Spotify developer dashboard](https://developer.spotify.com/dashboard) → your app → **Edit settings** → **Redirect URIs**, add:
   - `https://breezesk.vercel.app/api/spotify/callback` (your `NEXT_PUBLIC_SITE_URL` + `/api/spotify/callback`; add the custom domain's too if you switch);
   - `http://127.0.0.1:3000/api/spotify/callback` for local development. Spotify accepts loopback IPs only, not `localhost`, so locally set `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000` and open the CMS at that address.

   While the app is in **Development mode**, add your own Spotify account's email under **User Management**, or Spotify rejects the connection.
2. **Credentials.** In Vercel → **Settings → Environment Variables** (Production), add `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`. Mark the secret **Sensitive**. Then redeploy. (Or put both in `.env.vercel.local` and run `node scripts/vercel-env-push.mjs`.)
3. **Connect.** In the CMS, open **Settings → Social → Spotify → Connect** and approve on Spotify. Do this from the site's own address (`NEXT_PUBLIC_SITE_URL`), not a preview URL.

How it works:
- The refresh token is stored in the database (`app_secrets`, key `spotify_refresh_token`), never sent to the browser. Access tokens live only in server memory.
- `GET /api/spotify/now-playing` is public and returns only the track: title, artist, album, cover, link, progress. The CDN caches it for 3 seconds.
- The last track shown is saved too (`app_secrets`, key `spotify_last_track`, written only when the track changes). While Spotify is unreachable or rate limiting, the widget shows it as "Last played" instead of going blank.
- **Disconnect** in the CMS forgets the token. To revoke access on Spotify's side too, remove the app at spotify.com/account/apps. If Spotify rejects the token later, the site disconnects by itself; click **Connect** again.
- Optional `SPOTIFY_REFRESH_TOKEN` overrides the stored token while it is set.

---

## Alternative: Cloudflare R2 instead of Blob
Set `STORAGE_DRIVER=s3` and fill in the five `S3_*` values in `.env.vercel.local` (endpoint, bucket, access key, secret key, public URL). Then run `node scripts/vercel-env-push.mjs`.

In the bucket:
- Add a CORS rule allowing `PUT` from your site origin with header `content-type`.
- Add a lifecycle rule deleting `incoming/` after 1 day.
