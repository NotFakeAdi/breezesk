/**
 * Pushes production secrets from a local, git-ignored file to Vercel.
 *
 *   node scripts/vercel-env-push.mjs            # reads .env.vercel.local
 *
 * Only the variables listed in ALLOWED are sent, only non-empty values, and
 * values are passed on stdin (never on the command line), stored as Vercel
 * "sensitive" variables for Production. Existing values are overwritten.
 * Requires the project to be linked (`vercel link`) and the CLI signed in.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ALLOWED = [
  "AUTH_SECRET",
  "CRON_SECRET",
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_URL",
];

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

const missing = ALLOWED.filter((k) => !values[k]);
if (missing.length) {
  console.error(`\n  Fill these in ${path.basename(file)} first: ${missing.join(", ")}\n`);
  process.exit(1);
}

for (const url of ["S3_ENDPOINT", "S3_PUBLIC_URL"]) {
  if (!/^https:\/\/[^\s/]+/.test(values[url])) {
    console.error(`\n  ${url} must be an https:// URL (got "${values[url]}").\n`);
    process.exit(1);
  }
  values[url] = values[url].replace(/\/+$/, "");
}

const bin = path.resolve(".tools/node_modules/.bin", process.platform === "win32" ? "vercel.cmd" : "vercel");
const cli = fs.existsSync(bin) ? bin : "vercel";

let failed = 0;
for (const name of ALLOWED) {
  const res = spawnSync(cli, ["env", "add", name, "--environment", "production", "--sensitive", "--force", "--yes"], {
    input: values[name],
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  const ok = res.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}${ok ? "" : `\n${(res.stderr || res.stdout || "").trim()}`}`);
}

console.log(failed ? `\n  ${failed} variable(s) failed.\n` : "\n  All production variables are set. You can delete the local file now.\n");
process.exit(failed ? 1 : 0);
