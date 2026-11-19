import { describe, expect, it } from "vitest";
import { generateToken, sha256Hex } from "@/lib/auth/crypto";
import { hashPassword, needsRehash, validatePasswordStrength, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("hashes with scrypt and verifies", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash.startsWith("scrypt$15$8$3$")).toBe(true);
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(await verifyPassword("Correct horse battery staple", hash)).toBe(false);
    expect(needsRehash(hash)).toBe(false);
  });

  it("uses a unique salt per hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same password here"), hashPassword("same password here")]);
    expect(a).not.toBe(b);
  });

  it("rejects malformed hashes and oversized input safely", async () => {
    expect(await verifyPassword("x", "md5$abc")).toBe(false);
    expect(await verifyPassword("x".repeat(10_000), await hashPassword("short-but-fine-123"))).toBe(false);
  });

  it("flags weaker parameters for rehash", () => {
    expect(needsRehash("scrypt$14$8$1$c2FsdA==$aGFzaA==")).toBe(true);
  });
});

describe("password policy", () => {
  it("enforces length and variety", () => {
    expect(validatePasswordStrength("short")).toMatch(/at least/);
    expect(validatePasswordStrength("aaaaaaaaaaaaaaaa")).toMatch(/repeated/);
    expect(validatePasswordStrength("alllowercaseletters")).toBeNull(); // 16+ chars is fine
    expect(validatePasswordStrength("abcdefghijkl")).toMatch(/mix/);
    expect(validatePasswordStrength("Abcdefgh1234")).toBeNull();
    expect(validatePasswordStrength("breezeskEditor2026", "breezesk@example.com")).toMatch(/email/);
  });
});

describe("tokens", () => {
  it("generates 256-bit url-safe tokens and stable hashes", () => {
    const t = generateToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateToken()).not.toBe(t);
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("network bucketing", async () => {
  const { networkOf } = await import("@/lib/auth/session");
  it("keeps IPv4 and collapses IPv6 to its /64", () => {
    expect(networkOf("203.0.113.9")).toBe("203.0.113.9");
    expect(networkOf("::ffff:203.0.113.9")).toBe("203.0.113.9");
    expect(networkOf("2001:db8:abcd:12:1:2:3:4")).toBe("2001:db8:abcd:12::/64");
    expect(networkOf("2001:db8:abcd:12::9")).toBe("2001:db8:abcd:12::/64");
    expect(networkOf("2001:0db8::1")).toBe("2001:db8:0:0::/64");
    expect(networkOf("2001:db8:abcd:12::9")).toBe(networkOf("2001:db8:abcd:12:ffff::1"));
  });
});
