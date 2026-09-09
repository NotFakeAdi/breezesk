import Cmd from "./Cmd";
import Fade from "./Fade";
import { stats } from "@/lib/site";

export default function Whoami() {
  return (
    <Cmd id="whoami" cmd="whoami" note="identity">
      <div className="grid gap-10 md:grid-cols-12">
        <Fade className="md:col-span-7">
          <p className="t-lg max-w-[42ch]">
            Four desks, one book. Decide with incomplete information, size the
            bet, take the hit when you&rsquo;re wrong, show up again tomorrow.
          </p>
          <p className="mt-5 max-w-[58ch] text-muted">
            Same job whether the arena is a chart, a barbell or a blank page.
            The only difference is what it costs you to be wrong.
          </p>
        </Fade>

        {/* Key/value block — terminal env output */}
        <Fade delay={120} className="md:col-span-4 md:col-start-9">
          <dl className="text-[0.8125rem]">
            {stats.map((s) => (
              <div
                key={s.key}
                className="flex items-baseline gap-4 border-b border-hairline py-2 last:border-b-0"
              >
                <dt className="w-[10.5rem] shrink-0 text-faint">{s.key}</dt>
                <dd className={s.pending ? "text-faint" : "text-fg"}>
                  {s.value}
                  {s.pending && (
                    <span className="ml-2 text-[0.625rem] uppercase tracking-[0.14em] text-short">
                      null
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </Fade>
      </div>
    </Cmd>
  );
}
