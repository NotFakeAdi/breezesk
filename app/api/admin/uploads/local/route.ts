import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { MAX_UPLOAD_BYTES } from "@/lib/media/service";
import { signLocalUpload, storage } from "@/lib/storage";

/**
 * Development-only upload target for STORAGE_DRIVER=local. Mirrors the
 * presigned-PUT contract of the S3 driver: the URL is signed by the server,
 * bound to one key, content type and size, and expires after 10 minutes.
 * The request must also carry a valid admin session.
 */
export async function PUT(request: NextRequest) {
  if (storage().driver !== "local") return NextResponse.json({ error: "Not available" }, { status: 404 });
  if (!(await getCurrentSession())) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Bad origin" }, { status: 403 });

  const params = request.nextUrl.searchParams;
  const key = params.get("key") ?? "";
  const expires = Number(params.get("expires"));
  const size = Number(params.get("size"));
  const sig = params.get("sig") ?? "";
  const contentType = request.headers.get("content-type") ?? "";

  if (!key.startsWith("incoming/") || !Number.isFinite(expires) || Date.now() > expires) {
    return NextResponse.json({ error: "Upload link expired" }, { status: 403 });
  }
  const expected = Buffer.from(signLocalUpload(key, expires, contentType, size));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const body = Buffer.from(await request.arrayBuffer());
  if (body.length !== size || body.length > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Size mismatch" }, { status: 400 });
  }
  await storage().put(key, body, contentType);
  return new NextResponse(null, { status: 200 });
}
