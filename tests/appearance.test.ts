import { describe, expect, it } from "vitest";
import { appearanceSchema, parseSetting } from "@/lib/settings/schema";

describe("appearance typeface", () => {
  it("defaults to the uniform sans style, including for settings saved before it existed", () => {
    expect(appearanceSchema.parse({}).typeface).toBe("sans");
    expect(parseSetting("appearance", { accent: "#C8381E", paper: "paper", showReadingProgress: true }).typeface).toBe("sans");
  });

  it("keeps the editorial serif style when chosen", () => {
    expect(parseSetting("appearance", { typeface: "serif" }).typeface).toBe("serif");
  });

  it("rejects unknown styles", () => {
    expect(appearanceSchema.safeParse({ typeface: "comic" }).success).toBe(false);
  });
});
