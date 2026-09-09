import Cmd from "./Cmd";
import Fade from "./Fade";
import SignupForm from "./SignupForm";
import { socials, site } from "@/lib/site";

export default function Subscribe() {
  return (
    <Cmd id="subscribe" cmd="./subscribe" note="contact">
      <div className="grid gap-10 md:grid-cols-12">
        <Fade className="md:col-span-6">
          <p className="t-lg max-w-[26ch]">
            Algorithms pick who sees a post. Nobody picks who opens an email.
          </p>
          <div className="mt-6">
            <SignupForm />
          </div>
        </Fade>

        <Fade delay={120} className="md:col-span-5 md:col-start-8">
          <p className="t-key mb-3 text-faint">links</p>
          <ul className="text-[0.8125rem]">
            {socials.map((s) => (
              <li key={s.label} className="border-b border-hairline first:border-t">
                {s.live ? (
                  <a
                    href={s.href}
                    target={s.href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                    className="group flex items-baseline justify-between gap-6 py-2.5 transition-colors hover:text-signal-ink"
                  >
                    <span>{s.label}</span>
                    <span className="text-muted transition-colors group-hover:text-signal-ink">
                      {s.handle} ↗
                    </span>
                  </a>
                ) : (
                  <div className="flex items-baseline justify-between gap-6 py-2.5 text-faint">
                    <span>{s.label}</span>
                    <span className="text-[0.625rem] uppercase tracking-[0.14em]">
                      offline
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Fade>
      </div>

      <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 text-faint">
        <span>
          {site.host}
          <span className="text-signal-ink">:~$</span> exit
        </span>
        <span className="t-key">© {new Date().getFullYear()} {site.name}</span>
      </footer>
    </Cmd>
  );
}
