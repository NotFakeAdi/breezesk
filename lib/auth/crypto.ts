import { createHash, createHmac, randomBytes } from "node:crypto";

/** 256-bit random token, URL-safe. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Keyed hash for values we need to compare but never want to store in the
 * clear (client IPs). Uses AUTH_SECRET so hashes cannot be reversed with a
 * rainbow table of the IPv4 space.
 */
export function hmac(value: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(value).digest("base64url");
}
