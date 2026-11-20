/**
 * Input validation for publishArticleAction: "now" (server clock) and ISO
 * dates pass through to the service; anything else is rejected.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const publishArticle = vi.fn(async (_input: { publishAt?: string | null }) => ({ ok: true as const, version: 2, savedAt: "" }));

vi.mock("@/lib/auth/dal", () => ({ requireAdmin: async () => ({ user: { id: "00000000-0000-4000-8000-000000000001" } }) }));
vi.mock("@/lib/revalidate", () => ({ invalidate: () => {}, invalidateArticle: () => {}, TAGS: { taxonomy: "taxonomy" } }));
vi.mock("@/lib/articles/service", () => ({ publishArticle }));

const { publishArticleAction } = await import("@/lib/articles/actions");
const id = "00000000-0000-4000-8000-0000000000aa";

describe("publishArticleAction publishAt", () => {
  beforeEach(() => publishArticle.mockClear());

  it.each([undefined, null, "now", "2026-11-20T10:00:00.000Z", "2026-11-20T10:00:00+02:00"])("accepts %s", async (publishAt) => {
    const res = await publishArticleAction({ id, baseVersion: 1, publishAt });
    expect(res.ok).toBe(true);
    expect(publishArticle).toHaveBeenCalledOnce();
    expect(publishArticle.mock.calls[0][0].publishAt).toBe(publishAt);
  });

  it.each(["", "NOW", "now ", "tomorrow", "2026-11-20", "2026-11-20T10:00:00"])("rejects %j", async (publishAt) => {
    const res = await publishArticleAction({ id, baseVersion: 1, publishAt });
    expect(res.ok).toBe(false);
    expect(publishArticle).not.toHaveBeenCalled();
  });
});
