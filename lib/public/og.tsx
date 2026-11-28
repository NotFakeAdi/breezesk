import "server-only";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

type CardInput = {
  /** Small caps line at the top left, e.g. the section name. */
  kicker: string;
  /** The big line: the site name or an article title. */
  title: string;
  /** Bottom line: the tagline, or byline and date. */
  footer: string;
  siteName: string;
  accent: string;
  paper: "paper" | "white";
  /** Site card: one huge uppercase word. Article card: a headline that wraps. */
  variant: "site" | "article";
};

const INK = "#111110";

/** Headline size that keeps long titles inside the card (Satori does no auto-fit). */
function headlineSize(title: string) {
  const n = title.length;
  if (n <= 28) return 92;
  if (n <= 48) return 80;
  if (n <= 72) return 66;
  if (n <= 100) return 56;
  return 48;
}

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * The typographic share card: black on paper, hairline rules, the accent as
 * a single mark. Rendered to PNG bytes so callers can cache the result.
 */
export async function renderCard(input: CardInput): Promise<Uint8Array> {
  const background = input.paper === "white" ? "#ffffff" : "#f6f5f0";
  const title = input.variant === "article" ? clip(input.title, 130) : input.title;
  const response = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background,
          color: INK,
          padding: "56px 64px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            letterSpacing: 2,
            textTransform: "uppercase",
            borderBottom: `2px solid ${INK}`,
            paddingBottom: 18,
          }}
        >
          <span>{clip(input.kicker, 48)}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {input.variant === "article" ? <span style={{ fontWeight: 700 }}>{input.siteName}</span> : null}
            <span style={{ color: input.accent }}>●</span>
          </span>
        </div>
        {input.variant === "site" ? (
          <div style={{ display: "flex", fontSize: 196, fontWeight: 800, letterSpacing: -10, lineHeight: 0.9, textTransform: "uppercase" }}>
            {title}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              fontSize: headlineSize(title),
              fontWeight: 800,
              letterSpacing: -2,
              lineHeight: 1.04,
              maxWidth: 1060,
            }}
          >
            {title}
          </div>
        )}
        <div
          style={{
            display: "flex",
            fontSize: input.variant === "site" ? 38 : 28,
            lineHeight: 1.2,
            borderTop: `2px solid ${INK}`,
            paddingTop: 22,
            maxWidth: 1072,
            color: input.variant === "site" ? INK : "#4a4a46",
          }}
        >
          {clip(input.footer, 110)}
        </div>
      </div>
    ),
    OG_SIZE,
  );
  return new Uint8Array(await response.arrayBuffer());
}

/** PNG response for a rendered card. Browsers keep it an hour; Vercel's CDN a day. */
export function cardResponse(png: Uint8Array) {
  return new Response(png as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
