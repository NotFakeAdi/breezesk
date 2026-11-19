import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Public media origin (R2 custom domain / r2.dev URL) when using S3 storage. */
const mediaOrigin = (() => {
  try {
    return process.env.S3_PUBLIC_URL ? new URL(process.env.S3_PUBLIC_URL) : null;
  } catch {
    return null;
  }
})();

/** Vercel Blob serves public objects from <storeId>.public.blob.vercel-storage.com; browsers upload via vercel.com/api/blob. */
const usesBlob = process.env.STORAGE_DRIVER === "blob";
const BLOB_HOST = "*.public.blob.vercel-storage.com";

const uploadOrigin = (() => {
  try {
    return process.env.S3_ENDPOINT ? new URL(process.env.S3_ENDPOINT).origin : null;
  } catch {
    return null;
  }
})();

/**
 * Live Discord presence (components/site/DiscordPresence.tsx): Lanyard's REST
 * API and socket, plus Discord avatars / Rich Presence art and Spotify covers.
 */
const PRESENCE_CONNECT = "https://api.lanyard.rest wss://api.lanyard.rest";
const PRESENCE_IMAGES = "https://cdn.discordapp.com https://media.discordapp.net https://i.scdn.co";

/**
 * Content Security Policy. Article content is rendered from structured JSON
 * (never raw HTML), so the CSP is a second line of defence. Inline scripts
 * are needed by Next.js' streaming runtime; everything else is locked down.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://i.ytimg.com ${PRESENCE_IMAGES}${mediaOrigin ? ` ${mediaOrigin.origin}` : ""}${usesBlob ? ` https://${BLOB_HOST}` : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' ${PRESENCE_CONNECT}${uploadOrigin ? ` ${uploadOrigin} https://*.r2.cloudflarestorage.com` : ""}${usesBlob ? " https://vercel.com https://*.blob.vercel-storage.com" : ""}${isDev ? " ws:" : ""}`,
  "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://s.tradingview.com https://www.tradingview-widget.com",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Public editorial content: refreshed in the background every 5 minutes
    // (so scheduled posts appear on time even without the cron), and
    // immediately when the editor publishes.
    editorial: { stale: 300, revalidate: 300, expire: 86400 },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    localPatterns: [{ pathname: "/media/**" }, { pathname: "/images/**" }],
    remotePatterns: [
      ...(mediaOrigin
        ? [
            {
              protocol: mediaOrigin.protocol.replace(":", "") as "http" | "https",
              hostname: mediaOrigin.hostname,
              pathname: "/**",
            },
          ]
        : []),
      ...(usesBlob ? [{ protocol: "https" as const, hostname: BLOB_HOST, pathname: "/media/**" }] : []),
    ],
  },
  experimental: {
    serverActions: { bodySizeLimit: "3mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
        ],
      },
    ];
  },
};

export default nextConfig;
