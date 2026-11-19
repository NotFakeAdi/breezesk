"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f6f5f0", color: "#111110", fontFamily: "Georgia, serif" }}>
        <title>Something went wrong — BreezeSK</title>
        <main style={{ maxWidth: 720, margin: "0 auto", padding: "18vh 24px" }}>
          <p style={{ fontFamily: "monospace", fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", color: "#6c6a63" }}>
            Unexpected error
          </p>
          <h1 style={{ fontSize: 48, lineHeight: 1, fontWeight: 400, margin: "16px 0 24px" }}>BreezeSK is temporarily unavailable.</h1>
          <button
            type="button"
            onClick={() => retry()}
            style={{ border: "1px solid #111110", background: "transparent", padding: "10px 16px", cursor: "pointer", fontSize: 14 }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
