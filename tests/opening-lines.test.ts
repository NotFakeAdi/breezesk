import { describe, expect, it } from "vitest";
import { openingLines } from "@/lib/public/queries";

const LONG = "and the rally that began in the spring has now run for six straight months without a meaningful pause along the way";

describe("openingLines", () => {
  it("takes whole sentences up to the limit", () => {
    expect(openingLines("First one. Second one! Third one?")).toBe("First one. Second one! Third one?");
    expect(openingLines(`Prices held. Traders waited, ${LONG}, ${LONG}.`)).toBe("Prices held.");
  });

  it("keeps decimals and web addresses inside a sentence", () => {
    expect(openingLines(`Bitcoin rose 3.5% on Monday. Then it fell back, ${LONG}, ${LONG}.`)).toBe("Bitcoin rose 3.5% on Monday.");
    expect(openingLines("Read more at breezesk.com today. It is free.")).toBe("Read more at breezesk.com today. It is free.");
  });

  it("does not stop after an initial or a short form", () => {
    expect(openingLines(`The U.S. Federal Reserve held rates. Officials said little, ${LONG}, ${LONG}.`)).toBe(
      "The U.S. Federal Reserve held rates.",
    );
    expect(openingLines(`Mr. Smith left early. Then, ${LONG}, ${LONG}.`)).toBe("Mr. Smith left early.");
    expect(openingLines(`Use a tool, e.g. a chart. Then, ${LONG}, ${LONG}.`)).toBe("Use a tool, e.g. a chart.");
  });

  it("never runs a heading or caption into the first sentence", () => {
    expect(openingLines("Why it matters\nThe market fell today. Traders shrugged.")).toBe("The market fell today. Traders shrugged.");
    // The next subheading ends the opening.
    expect(openingLines("Prices held.\nWhat comes next\nNobody knows.")).toBe("Prices held.");
  });

  it("ends with the last whole sentence when a paragraph trails off", () => {
    expect(openingLines("A full sentence. Then one without a stop\nAnother paragraph.")).toBe("A full sentence.");
  });

  it("falls back to a cut summary without a usable sentence", () => {
    expect(openingLines("no punctuation at all here")).toBe("no punctuation at all here");
    const cut = openingLines(`Heading\nOne sentence, ${LONG}, ${LONG}.`);
    expect(cut.startsWith("One sentence,")).toBe(true);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(201);
    expect(openingLines("")).toBe("");
    expect(openingLines("  \n \n")).toBe("");
  });

  it("handles quotes and emoji", () => {
    expect(openingLines("“Sell,” he said. “Now.” 🚀 Done!")).toBe("“Sell,” he said. “Now.” 🚀 Done!");
  });
});
