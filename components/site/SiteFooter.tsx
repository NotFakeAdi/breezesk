import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { TAGS } from "@/lib/cache";
import { getSiteSettings } from "@/lib/settings";
import { SOCIAL_LABELS } from "@/lib/settings/schema";
import { CopyEmail } from "./CopyEmail";
import { DiscordPresence } from "./DiscordPresence";
import { emailAddress, orderSocialLinks, SocialIcon } from "./SocialIcon";
import { SpotifyNowPlaying } from "./SpotifyNowPlaying";
import { TwoTone } from "./TwoTone";

/** Ink-black colophon: tagline, contact and socials, live Discord presence and Spotify, wordmark and disclaimer. */
export async function SiteFooter() {
  "use cache";
  cacheLife("editorial");
  cacheTag(TAGS.settings);
  const { general, social } = await getSiteSettings();
  const year = new Date().getFullYear();
  const email = emailAddress(social.links);
  // X, Telegram, Discord and Email first; Discord falls back to the presence ID's profile.
  const links = orderSocialLinks(social.links, social.discordId);
  const hasContact = !!email || links.length > 0;

  return (
    <footer className="mt-24 border-t border-paper/15 bg-ink text-paper selection:bg-paper selection:text-ink md:mt-32">
      <div className="container-page grid gap-12 py-14 md:grid-cols-12 md:gap-x-10 md:py-20 lg:gap-x-8">
        <div className="md:col-span-12 lg:col-span-5">
          <TwoTone
            as="p"
            text={general.tagline}
            className="headline max-w-md text-[1.85rem] leading-[1.1] md:text-[2.35rem]"
            quietClassName="text-paper/50"
          />
          {general.footerNote ? <p className="mt-5 max-w-md text-sm leading-relaxed text-paper/60">{general.footerNote}</p> : null}
        </div>

        {hasContact ? (
          <section aria-labelledby="footer-contact" className="md:col-span-7 lg:col-span-4">
            <h2 id="footer-contact" className="label mb-5 flex items-center gap-2 text-paper/55">
              <span aria-hidden className="size-1.5 bg-accent" />
              Get in touch
            </h2>
            {email ? (
              <div className="flex items-center gap-3">
                <a
                  href={`mailto:${email}`}
                  className="link-underline min-w-0 text-[1.375rem] font-medium leading-tight tracking-[-0.01em] text-paper wrap-anywhere md:text-[1.5rem]"
                >
                  {email}
                </a>
                <CopyEmail value={email} />
              </div>
            ) : null}
            {links.length ? (
              <ul aria-label="Elsewhere" className={`flex flex-wrap gap-2 ${email ? "mt-6" : ""}`}>
                {links.map((s) => {
                  const external = !s.url.startsWith("mailto:");
                  return (
                    <li key={`${s.platform}:${s.url}`}>
                      <a
                        href={s.url}
                        {...(external ? { target: "_blank", rel: "noopener noreferrer me" } : {})}
                        aria-label={SOCIAL_LABELS[s.platform]}
                        className="grid size-10 place-items-center rounded-full border border-paper/20 text-paper/85 transition-colors hover:border-paper hover:bg-paper hover:text-ink focus-visible:border-paper"
                      >
                        <SocialIcon platform={s.platform} className="size-[18px]" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        ) : null}

        <div className={`flex flex-col gap-6 md:col-span-5 lg:col-span-3 ${hasContact ? "" : "lg:col-start-10"}`}>
          {/* `empty:hidden` drops the wrapper (and its gap) when neither widget has anything to show. */}
          <div className="flex flex-col gap-3 empty:hidden">
            {social.discordId ? <DiscordPresence userId={social.discordId} variant="card" /> : null}
            {social.showSpotify ? <SpotifyNowPlaying variant="card" /> : null}
          </div>
          <nav aria-label="Browse" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span aria-hidden className="label text-paper/40">
              Browse
            </span>
            <ul className="flex flex-wrap items-baseline gap-x-2 text-[0.8125rem] text-paper/70">
              <li>
                <Link href="/archive" className="link-underline hover:text-paper">
                  Archive
                </Link>
              </li>
              <li aria-hidden className="text-paper/30">
                ·
              </li>
              <li>
                <Link href="/about" className="link-underline hover:text-paper">
                  About
                </Link>
              </li>
              <li aria-hidden className="text-paper/30">
                ·
              </li>
              <li>
                <a href="/feed.xml" className="link-underline hover:text-paper">
                  RSS
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      <div className="container-page overflow-hidden" aria-hidden>
        <p
          className="masthead-wordmark mb-[-0.06em]! select-none font-sans font-extrabold uppercase text-paper"
          style={{ ["--chars" as string]: Math.max(4, general.siteName.length) }}
        >
          {general.siteName}
        </p>
      </div>

      <div className="container-page flex flex-col gap-3 border-t border-paper/15 py-5 md:flex-row md:items-center md:justify-between">
        <p className="meta text-paper/55">
          © {year} {general.authorName}. All rights reserved.
        </p>
        {general.disclaimer ? (
          <p className="meta max-w-2xl normal-case tracking-normal text-paper/55 md:text-right">{general.disclaimer}</p>
        ) : null}
      </div>
    </footer>
  );
}
