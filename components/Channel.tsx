import Cmd from "./Cmd";
import Fade from "./Fade";
import { channel, videos } from "@/lib/site";

export default function Channel() {
  return (
    <Cmd id="channel" cmd="tail -f channel.log" note={channel.status}>
      <Fade>
        <p className="max-w-[56ch] text-muted">{channel.line}</p>
      </Fade>

      <ul className="mt-8 space-y-0 text-[0.8125rem]">
        {videos.map((v, i) => (
          <Fade
            key={v.title}
            as="li"
            delay={i * 70}
            className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-hairline py-2.5 transition-colors hover:bg-bg-2"
          >
              <span className="text-faint">
                [{String(i + 1).padStart(2, "0")}]
              </span>
              <span className="w-20 shrink-0 text-signal-ink">{v.kind}</span>
              <span className="w-24 shrink-0 text-muted">{v.status}</span>
            <span className="min-w-0 flex-1">{v.title}</span>
          </Fade>
        ))}
      </ul>

      <Fade delay={320}>
        <p className="mt-5 text-faint">
          <span className="caret" />
        </p>
      </Fade>
    </Cmd>
  );
}
