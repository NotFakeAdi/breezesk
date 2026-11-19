import { NextResponse } from "next/server";
import { storage } from "@/lib/storage";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
};

/**
 * Serves processed images when using the local storage driver (development).
 * In production with R2 the public bucket URL is used and this route 404s.
 * Only finalised objects under `media/` are reachable.
 */
export async function GET(_request: Request, ctx: RouteContext<"/media/[...key]">) {
  const { key: parts } = await ctx.params;
  const key = `media/${parts.join("/")}`;
  if (storage().driver !== "local" || !/^media\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|avif|gif)$/.test(key)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const body = await storage().get(key);
  if (!body) return new NextResponse("Not found", { status: 404 });
  const ext = key.split(".").pop() as string;
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[ext],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
