/**
 * Loads `.env.local` then `.env` for standalone scripts (Next.js loads these
 * itself for the app). Existing process variables always win.
 */
import fs from "node:fs";
import path from "node:path";

for (const file of [".env.local", ".env"]) {
  const full = path.resolve(process.cwd(), file);
  if (fs.existsSync(full)) process.loadEnvFile(full);
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`\n  Missing ${name}. Copy .env.example to .env.local and fill it in.\n`);
    process.exit(1);
  }
  return value;
}
