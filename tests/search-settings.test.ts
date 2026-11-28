import { describe, expect, it } from "vitest";
import { generalSchema, searchSchema } from "@/lib/settings/schema";

describe("search settings", () => {
  it("defaults to indexable with no verification codes (older saved settings)", () => {
    const parsed = generalSchema.parse({});
    expect(parsed.search).toEqual({ indexable: true, googleVerification: "", bingVerification: "" });
  });

  it("keeps only the code from a pasted meta tag or DNS record", () => {
    const parsed = searchSchema.parse({
      indexable: false,
      googleVerification: '<meta name="google-site-verification" content="abc_DEF-123" />',
      bingVerification: "  google-site-verification=XyZ987  ",
    });
    expect(parsed).toEqual({ indexable: false, googleVerification: "abc_DEF-123", bingVerification: "XyZ987" });
  });

  it("accepts a bare code and rejects anything that isn't one", () => {
    expect(searchSchema.parse({ googleVerification: "  plainCode42 " }).googleVerification).toBe("plainCode42");
    expect(searchSchema.safeParse({ googleVerification: '"><script>' }).success).toBe(false);
  });
});
