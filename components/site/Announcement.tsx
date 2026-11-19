import Link from "next/link";
import { getSiteSettings } from "@/lib/settings";
import { AnnouncementGate } from "./AnnouncementDismiss";

/** Short, stable id for an announcement, so dismissing one does not hide the next. */
function announcementId(parts: string[]): string {
  let h = 0x811c9dc5;
  for (const ch of parts.join("␟")) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** The optional one-line bar above the header (Settings → General). Readers can dismiss it. */
export async function AnnouncementBar() {
  const { general } = await getSiteSettings();
  const a = general.announcement;
  if (!a.enabled || !a.text) return null;
  const external = /^https?:\/\//.test(a.href);
  const linkClass = "ml-1.5 whitespace-nowrap font-medium underline decoration-paper/40 underline-offset-4 hover:decoration-paper";

  return (
    <AnnouncementGate id={announcementId([a.text, a.linkLabel, a.href])}>
      <p>
        <span>{a.text}</span>
        {a.linkLabel && a.href ? (
          external ? (
            <a href={a.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {a.linkLabel} ↗
            </a>
          ) : (
            <Link href={a.href} className={linkClass}>
              {a.linkLabel} →
            </Link>
          )
        ) : null}
      </p>
    </AnnouncementGate>
  );
}
