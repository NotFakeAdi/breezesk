/**
 * Runs once when a server instance starts. Validates the environment in
 * production so a missing or weak secret fails loudly at boot instead of
 * at the first sign-in or upload.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { env } = await import("./lib/env");
  env();
}
