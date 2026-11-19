import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { localDataDir } from "../env";
import { generateToken, hmac } from "../auth/crypto";

/**
 * Object storage abstraction.
 *  - `blob`: Vercel Blob (default on Vercel). The store is created inside the
 *    Vercel project and BLOB_READ_WRITE_TOKEN is injected automatically.
 *    Browsers upload directly with a short-lived client token scoped to one
 *    pathname, content type and size; unprocessed uploads expire after a day.
 *  - `s3`: Cloudflare R2 (or any S3-compatible store). Browsers upload directly
 *    with short-lived presigned PUT URLs; the bucket is served publicly from
 *    S3_PUBLIC_URL (e.g. an R2 custom domain).
 *  - `local`: files on disk under LOCAL_DATA_DIR/uploads, uploaded through an
 *    authenticated route handler and served by `app/media/[...key]/route.ts`.
 *    Development only — serverless hosts have no persistent disk.
 */

export type UploadTarget =
  | { method: "PUT"; url: string; headers: Record<string, string> }
  | { method: "BLOB"; pathname: string; token: string; contentType: string };

export type StorageDriver = "local" | "s3" | "blob";

export interface Storage {
  driver: StorageDriver;
  createUploadTarget(key: string, contentType: string, size: number): Promise<UploadTarget>;
  get(key: string): Promise<Buffer | null>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  publicUrl(key: string): string;
}

/* ------------------------------- local ----------------------------------- */

const uploadsDir = () => path.join(localDataDir(), "uploads");

function resolveLocal(key: string): string {
  if (!/^[a-z0-9][a-z0-9/_.-]*$/i.test(key) || key.includes("..")) throw new Error("Invalid storage key");
  const full = path.join(uploadsDir(), key);
  if (!full.startsWith(uploadsDir())) throw new Error("Invalid storage key");
  return full;
}

/** Signs a local upload so only the server-issued target can be written. */
export function signLocalUpload(key: string, expires: number, contentType: string, size: number): string {
  return hmac(`upload:${key}:${expires}:${contentType}:${size}`);
}

const localStorage: Storage = {
  driver: "local",
  async createUploadTarget(key, contentType, size) {
    const expires = Date.now() + 10 * 60 * 1000;
    const sig = signLocalUpload(key, expires, contentType, size);
    const qs = new URLSearchParams({ key, expires: String(expires), sig, size: String(size), nonce: generateToken() });
    return { url: `/api/admin/uploads/local?${qs.toString()}`, method: "PUT", headers: { "Content-Type": contentType } };
  },
  async get(key) {
    try {
      return await fs.readFile(resolveLocal(key));
    } catch {
      return null;
    }
  },
  async put(key, body) {
    const full = resolveLocal(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, body);
  },
  async delete(key) {
    await fs.rm(resolveLocal(key), { force: true });
  },
  async exists(key) {
    try {
      await fs.access(resolveLocal(key));
      return true;
    } catch {
      return false;
    }
  },
  publicUrl(key) {
    // Keys look like `media/2026/11/<id>.jpg`, served by app/media/[...key]/route.ts.
    return `/${key}`;
  },
};

/* --------------------------------- s3 ------------------------------------ */

let s3Client: S3Client | null = null;

function s3Config() {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL } = process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY || !S3_PUBLIC_URL) {
    throw new Error(
      "STORAGE_DRIVER=s3 requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_PUBLIC_URL.",
    );
  }
  return {
    endpoint: S3_ENDPOINT,
    region: S3_REGION || "auto",
    bucket: S3_BUCKET,
    accessKeyId: S3_ACCESS_KEY_ID,
    secretAccessKey: S3_SECRET_ACCESS_KEY,
    publicUrl: S3_PUBLIC_URL.replace(/\/+$/, ""),
  };
}

function client(): S3Client {
  if (s3Client) return s3Client;
  const c = s3Config();
  s3Client = new S3Client({
    region: c.region,
    endpoint: c.endpoint,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    // R2 does not support the newer default integrity checksums on presigned PUTs.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return s3Client;
}

const s3Storage: Storage = {
  driver: "s3",
  async createUploadTarget(key, contentType, size) {
    const c = s3Config();
    // Content-Type and Content-Length are part of the signature: the browser
    // cannot upload a different type or a larger file with this URL.
    const command = new PutObjectCommand({ Bucket: c.bucket, Key: key, ContentType: contentType, ContentLength: size });
    const url = await getSignedUrl(client(), command, {
      expiresIn: 600,
      signableHeaders: new Set(["content-type", "content-length"]),
    });
    return { url, method: "PUT", headers: { "Content-Type": contentType } };
  },
  async get(key) {
    try {
      const res = await client().send(new GetObjectCommand({ Bucket: s3Config().bucket, Key: key }));
      if (!res.Body) return null;
      return Buffer.from(await res.Body.transformToByteArray());
    } catch {
      return null;
    }
  },
  async put(key, body, contentType) {
    await client().send(
      new PutObjectCommand({
        Bucket: s3Config().bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  },
  async delete(key) {
    await client().send(new DeleteObjectCommand({ Bucket: s3Config().bucket, Key: key }));
  },
  async exists(key) {
    try {
      await client().send(new HeadObjectCommand({ Bucket: s3Config().bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  },
  publicUrl(key) {
    return `${s3Config().publicUrl}/${key}`;
  },
};

/* -------------------------------- blob ----------------------------------- */

function blobToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new Error(
      "STORAGE_DRIVER=blob requires BLOB_READ_WRITE_TOKEN. Create a Blob store in the Vercel project (Storage → Blob) — Vercel adds the token automatically.",
    );
  }
  return token;
}

/**
 * Public base URL of the store. Read-write tokens look like
 * `vercel_blob_rw_<storeId>_<secret>` and public objects are served from
 * `https://<storeId>.public.blob.vercel-storage.com`. BLOB_PUBLIC_URL overrides.
 */
export function blobPublicBase(): string {
  if (process.env.BLOB_PUBLIC_URL) return process.env.BLOB_PUBLIC_URL.replace(/\/+$/, "");
  const storeId = blobToken().split("_")[3];
  if (!storeId) throw new Error("Unrecognised BLOB_READ_WRITE_TOKEN format; set BLOB_PUBLIC_URL.");
  return `https://${storeId.toLowerCase()}.public.blob.vercel-storage.com`;
}

const blobStorage: Storage = {
  driver: "blob",
  async createUploadTarget(key, contentType, size) {
    const { generateClientTokenFromReadWriteToken } = await import("@vercel/blob/client");
    const token = await generateClientTokenFromReadWriteToken({
      token: blobToken(),
      pathname: key,
      allowedContentTypes: [contentType],
      maximumSizeInBytes: size,
      validUntil: Date.now() + 10 * 60 * 1000,
      addRandomSuffix: false,
      allowOverwrite: false,
      // Unprocessed originals (which may still carry EXIF/GPS) delete themselves.
      ttlDays: 1,
    });
    return { method: "BLOB", pathname: key, token, contentType };
  },
  async get(key) {
    const { get } = await import("@vercel/blob");
    try {
      const res = await get(key, { access: "public", token: blobToken(), useCache: false });
      if (!res || !res.stream) return null;
      return Buffer.from(await new Response(res.stream).arrayBuffer());
    } catch {
      return null;
    }
  },
  async put(key, body, contentType) {
    const { put } = await import("@vercel/blob");
    await put(key, body, {
      access: "public",
      token: blobToken(),
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 31536000,
    });
  },
  async delete(key) {
    const { del } = await import("@vercel/blob");
    await del(key, { token: blobToken() });
  },
  async exists(key) {
    const { head } = await import("@vercel/blob");
    try {
      await head(key, { token: blobToken() });
      return true;
    } catch {
      return false;
    }
  },
  publicUrl(key) {
    return `${blobPublicBase()}/${key}`;
  },
};

export function storage(): Storage {
  const configured = process.env.STORAGE_DRIVER;
  const driver: StorageDriver = configured === "s3" || configured === "blob" ? configured : "local";
  if (driver === "local" && process.env.VERCEL) {
    throw new Error("Local storage cannot be used on Vercel. Set STORAGE_DRIVER=blob (Vercel Blob) or s3 (R2).");
  }
  return driver === "blob" ? blobStorage : driver === "s3" ? s3Storage : localStorage;
}

export function publicMediaUrl(storageKey: string): string {
  return storage().publicUrl(storageKey);
}
