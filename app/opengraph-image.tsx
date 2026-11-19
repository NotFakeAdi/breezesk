import { ImageResponse } from "next/og";
import { getSiteSettings } from "@/lib/settings";

export const alt = "BreezeSK — an independent magazine";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default social card: typographic, black on paper, generated at build time. */
export default async function OpengraphImage() {
  const { general, appearance } = await getSiteSettings();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: appearance.paper === "white" ? "#ffffff" : "#f6f5f0",
          color: "#111110",
          padding: "56px 64px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, letterSpacing: 2, textTransform: "uppercase", borderBottom: "2px solid #111110", paddingBottom: 18 }}>
          <span>An independent magazine</span>
          <span style={{ color: appearance.accent }}>●</span>
        </div>
        <div style={{ display: "flex", fontSize: 196, fontWeight: 800, letterSpacing: -10, lineHeight: 0.9, textTransform: "uppercase" }}>
          {general.siteName}
        </div>
        <div style={{ display: "flex", fontSize: 38, lineHeight: 1.2, borderTop: "2px solid #111110", paddingTop: 22, maxWidth: 1000 }}>
          {general.tagline}
        </div>
      </div>
    ),
    size,
  );
}
