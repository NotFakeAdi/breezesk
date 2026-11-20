import { describe, expect, it } from "vitest";
import { stepsFromReferrer, stepsToPreviousPage } from "@/components/site/back";

const site = "https://breezesk.vercel.app";

describe("stepsToPreviousPage", () => {
  it("goes one step back to the page the reader came from", () => {
    expect(stepsToPreviousPage([`${site}/`, `${site}/articles/a`], 1, `${site}/articles/a`)).toBe(1);
  });

  it("skips in-page jumps so Back leaves the article", () => {
    const urls = [`${site}/category/x`, `${site}/articles/a`, `${site}/articles/a#one`, `${site}/articles/a#two`];
    expect(stepsToPreviousPage(urls, 3, `${site}/articles/a#two`)).toBe(3);
  });

  it("treats a different query string as a different page", () => {
    const urls = [`${site}/archive`, `${site}/archive?page=2`];
    expect(stepsToPreviousPage(urls, 1, `${site}/archive?page=2`)).toBe(1);
  });

  it("returns null on the first page in the tab", () => {
    expect(stepsToPreviousPage([`${site}/articles/a`], 0, `${site}/articles/a`)).toBeNull();
  });

  it("returns null when every earlier entry is the same page", () => {
    const urls = [`${site}/articles/a`, `${site}/articles/a#one`];
    expect(stepsToPreviousPage(urls, 1, `${site}/articles/a#one`)).toBeNull();
  });

  it("never steps back to another site", () => {
    const urls = ["https://www.google.com/search?q=x", `${site}/articles/a`];
    expect(stepsToPreviousPage(urls, 1, `${site}/articles/a`)).toBeNull();
  });

  it("ignores missing or broken entries", () => {
    const urls = [`${site}/`, null, "not a url", `${site}/articles/a`];
    expect(stepsToPreviousPage(urls, 3, `${site}/articles/a`)).toBe(3);
  });

  it("copes with an unknown position", () => {
    expect(stepsToPreviousPage([`${site}/`], -1, `${site}/articles/a`)).toBeNull();
  });
});

describe("stepsFromReferrer", () => {
  it("goes back when the reader came from another page on this site in this tab", () => {
    expect(stepsFromReferrer(`${site}/`, `${site}/articles/a`, 2)).toBe(1);
  });

  it("follows the fallback for a page opened in a new tab", () => {
    expect(stepsFromReferrer(`${site}/`, `${site}/articles/a`, 1)).toBeNull();
  });

  it("follows the fallback for visitors from elsewhere or with no referrer", () => {
    expect(stepsFromReferrer("https://www.google.com/", `${site}/articles/a`, 3)).toBeNull();
    expect(stepsFromReferrer("", `${site}/articles/a`, 3)).toBeNull();
  });

  it("follows the fallback when the referrer is this same page (a reload)", () => {
    expect(stepsFromReferrer(`${site}/articles/a`, `${site}/articles/a#x`, 3)).toBeNull();
  });
});
