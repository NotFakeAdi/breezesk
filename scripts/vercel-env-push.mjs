/**
 * Pushes production secrets from a local, git-ignored file to Vercel.
 *
 *   node scripts/vercel-env-push.mjs            # reads .env.vercel.local
 *
 * AUTH_SECRET and CRON_SECRET are required. The S3_* values are only needed
 * when using Cloudflare R2 instead of Vercel Blob; they are pushed only when
 * all five are filled in. The optional SPOTIFY_* values are pushed when filled
 * in. Only allow-listed names are sent, values travel on
 * stdin (never on the command line) and are stored as Vercel "sensitive"
 * Production variables; existing values are overwritten.
 * Requires the project to be linked (`vercel link`) and the CLI signed in.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REQUIRED = ["AUTH_SECRET", "CRON_SECRET"];
const R2 = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL"];
const OPTIONAL = ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET"];
const ALLOWED = [...REQUIRED, ...R2, ...OPTIONAL];

const file = path.resolve(process.argv[2] || ".env.vercel.local");
if (!fs.existsSync(file)) {
  console.error(`\n  ${file} not found.\n`);
  process.exit(1);
}

const values = {};
for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m && ALLOWED.includes(m[1]) && m[2]) values[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const missing = REQUIRED.filter((k) => !values[k]);
if (missing.length) {
  console.error(`\n  Fill these in ${path.basename(file)} first: ${missing.join(", ")}\n`);
  process.exit(1);
}
for (const k of REQUIRED) {
  if (values[k].length < 32) {
    console.error(`\n  ${k} must be at least 32 characters.\n`);
    process.exit(1);
  }
}

const r2Filled = R2.filter((k) => values[k]);
if (r2Filled.length && r2Filled.length < R2.length) {
  console.error(`\n  R2 is partly filled in. Fill all of ${R2.join(", ")} or leave them all empty (Vercel Blob).\n`);
  process.exit(1);
}
if (r2Filled.length) {
  for (const url of ["S3_ENDPOINT", "S3_PUBLIC_URL"]) {
    if (!/^https:\/\/[^\s/]+/.test(values[url])) {
      console.error(`\n  ${url} must be an https:// URL (got "${values[url]}").\n`);
      process.exit(1);
    }
    values[url] = values[url].replace(/\/+$/, "");
  }
}
const toPush = [...REQUIRED, ...(r2Filled.length ? R2 : []), ...OPTIONAL.filter((k) => values[k])];

const bin = path.resolve(".tools/node_modules/.bin", process.platform === "win32" ? "vercel.cmd" : "vercel");
const cli = fs.existsSync(bin) ? bin : "vercel";

let failed = 0;
for (const name of toPush) {
  const res = spawnSync(cli, ["env", "add", name, "--environment", "production", "--sensitive", "--force", "--yes"], {
    input: values[name],
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  const ok = res.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}${ok ? "" : `\n${(res.stderr || res.stdout || "").trim()}`}`);
}

console.log(failed ? `\n  ${failed} variable(s) failed.\n` : "\n  Production secrets are set. You can delete the local file now.\n");
process.exit(failed ? 1 : 0);
