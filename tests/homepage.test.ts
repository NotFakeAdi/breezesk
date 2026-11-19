import { describe, expect, it } from "vitest";
import {
  DEFAULT_SECTIONS,
  HERO_HEADLINE,
  HERO_INTRO,
  parseSectionConfig,
  SECTION_META,
  SECTION_SCHEMAS,
  SECTION_TYPES,
  splitHeading,
} from "@/lib/homepage/schema";
import { aboutSchema, DEFAULT_FAQ, generalSchema, parseSetting } from "@/lib/settings/schema";

describe("splitHeading", () => {
  it("splits at the first sentence break", () => {
    expect(splitHeading("Most read. What readers keep coming back to.")).toEqual(["Most read.", "What readers keep coming back to."]);
    expect(splitHeading("Read it as it’s written! No algorithm in between.")).toEqual([
      "Read it as it’s written!",
      "No algorithm in between.",
    ]);
  });

  it("leaves single sentences and headings without a break alone", () => {
    expect(splitHeading("Latest")).toEqual(["Latest", ""]);
    expect(splitHeading("  Questions, answered.  ")).toEqual(["Questions, answered.", ""]);
    expect(splitHeading("")).toEqual(["", ""]);
  });

  it("needs a space after the stop, so numbers and URLs stay whole", () => {
    expect(splitHeading("Bitcoin at 1.5x")).toEqual(["Bitcoin at 1.5x", ""]);
    expect(splitHeading("breezesk.vercel.app")).toEqual(["breezesk.vercel.app", ""]);
  });
});

describe("homepage sections", () => {
  it("has metadata for every section type", () => {
    for (const type of SECTION_TYPES) expect(SECTION_META[type].label).toBeTruthy();
  });

  it("ships a default layout whose configs all validate", () => {
    for (const s of DEFAULT_SECTIONS) {
      expect(SECTION_SCHEMAS[s.type].safeParse(s.config).success, s.type).toBe(true);
    }
  });

  it("fills defaults for the new sections and rejects out-of-range values", () => {
    expect(parseSectionConfig("ticker", {})).toEqual({ source: "both", count: 20 });
    expect(parseSectionConfig("popular", {})).toEqual({ count: 5, days: 30 });
    expect(parseSectionConfig("follow", {})).toEqual({ text: "", showSocial: true });
    // An invalid period falls back to the defaults rather than breaking the page.
    expect(parseSectionConfig("popular", { days: 12 })).toEqual({ count: 5, days: 30 });
    expect(SECTION_SCHEMAS.ticker.safeParse({ source: "everything" }).success).toBe(false);
    expect(SECTION_SCHEMAS.statement.safeParse({ text: "x".repeat(281) }).success).toBe(false);
  });
});

describe("hero defaults", () => {
  it("opens with the hero and keeps old layouts working", () => {
    // A masthead saved before the hero existed still parses (and becomes the hero, in the first person).
    expect(parseSectionConfig("masthead", { intro: "Hello", showIssueLine: false })).toEqual({
      style: "hero",
      headline: HERO_HEADLINE,
      intro: "Hello",
      showIssueLine: false,
    });
    expect(HERO_HEADLINE).toMatch(/^I /);
    expect(HERO_INTRO).toMatch(/\bmy\b/i);
    // An explicitly cleared headline stays empty (the hero then uses the tagline).
    expect(parseSectionConfig("masthead", { headline: "" }).headline).toBe("");
  });

  it("keeps the paper theme, with a blue accent, by default", () => {
    expect(parseSetting("appearance", {}).paper).toBe("paper");
    expect(parseSetting("appearance", {}).accent).toBe("#1F45F0");
    expect(parseSetting("appearance", { paper: "white" }).paper).toBe("white");
    // The retired Night theme falls back to the default.
    expect(parseSetting("appearance", { paper: "night" }).paper).toBe("paper");
  });
});

describe("plainText", () => {
  it("drops highlight markers", async () => {
    const { plainText } = await import("@/components/site/Accent");
    expect(plainText("Markets, ideas and *the examined life.*")).toBe("Markets, ideas and the examined life.");
    expect(plainText("2 * 3 = 6")).toBe("2 * 3 = 6");
  });
});

describe("announcement setting", () => {
  it("is off by default, including for settings saved before it existed", () => {
    const general = parseSetting("general", { siteName: "BreezeSK" });
    expect(general.announcement).toEqual({ enabled: false, text: "", linkLabel: "", href: "" });
  });

  it("requires text when switched on, and a destination when there is link text", () => {
    const on = generalSchema.safeParse({ announcement: { enabled: true, text: "" } });
    expect(on.success).toBe(false);
    expect(on.error?.issues[0].path).toEqual(["announcement", "text"]);

    const label = generalSchema.safeParse({ announcement: { enabled: true, text: "New essay", linkLabel: "Read it" } });
    expect(label.error?.issues[0].path).toEqual(["announcement", "href"]);

    expect(
      generalSchema.safeParse({ announcement: { enabled: true, text: "New essay", linkLabel: "Read it", href: "/articles/x" } }).success,
    ).toBe(true);
  });

  it("only links to site paths or http(s) addresses", () => {
    for (const href of ["javascript:alert(1)", "//evil.example", "/\\evil", "data:text/html,x"]) {
      expect(generalSchema.safeParse({ announcement: { enabled: true, text: "Hi", linkLabel: "Go", href } }).success, href).toBe(false);
    }
  });
});

describe("about FAQ", () => {
  it("starts with the default questions and validates edits", () => {
    expect(parseSetting("about", {}).faq).toEqual(DEFAULT_FAQ);
    expect(aboutSchema.safeParse({ faq: [{ question: "", answer: "x" }] }).success).toBe(false);
    expect(aboutSchema.safeParse({ faq: Array.from({ length: 21 }, () => ({ question: "q", answer: "a" })) }).success).toBe(false);
    expect(aboutSchema.parse({ faq: [] }).faq).toEqual([]);
  });
});
