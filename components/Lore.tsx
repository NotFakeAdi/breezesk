import Image from "next/image";
import Cmd from "./Cmd";
import Fade from "./Fade";
import { notes, noteEdges, type Note } from "@/lib/site";

/**
 * Scatter canvas of the actual posts.
 *
 * Cards float at fixed XY coordinates and are wired together with elbow
 * connectors. The SVG uses a 0–100 viewBox with preserveAspectRatio="none" so
 * path coordinates match the cards' percentage positions exactly; strokes
 * carry vector-effect="non-scaling-stroke" or that stretch would smear them.
 *
 * Below `lg` it collapses to a vertical list — absolute positioning at phone
 * widths would just overlap into mush.
 */
export default function Lore() {
  const byId = Object.fromEntries(notes.map((n) => [n.id, n]));

  // Roughly the centre of a card, so connectors appear to touch it.
  const anchor = (id: string) => {
    const n = byId[id];
    return { x: n.x + 13, y: n.y + 10 };
  };

  return (
    <Cmd id="lore" cmd="cat ~/lore/*.txt" note={`${notes.length} entries`}>
      {/* ---------- Scatter (lg and up) ---------- */}
      <div className="relative hidden h-[56rem] w-full lg:block">
        <svg
          className="absolute inset-0 h-full w-full text-hairline"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {noteEdges.map(([a, b]) => {
            const p = anchor(a);
            const q = anchor(b);
            const midY = (p.y + q.y) / 2;
            return (
              <g key={`${a}-${b}`}>
                <path
                  d={`M ${p.x} ${p.y} L ${p.x} ${midY} L ${q.x} ${midY} L ${q.x} ${q.y}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  vectorEffect="non-scaling-stroke"
                />
                <circle cx={q.x} cy={q.y} r="0.35" className="fill-signal" />
                <circle cx={p.x} cy={p.y} r="0.35" className="fill-signal" />
              </g>
            );
          })}
        </svg>

        {notes.map((n, i) => (
          <Fade
            key={n.id}
            delay={i * 120}
            className="absolute w-[26%]"
            style={{ left: `${n.x}%`, top: `${n.y}%` }}
          >
            <NoteShot note={n} index={i} />
          </Fade>
        ))}
      </div>

      {/* ---------- Stacked (below lg) ---------- */}
      <ol className="relative space-y-6 border-l border-hairline pl-5 lg:hidden">
        {notes.map((n, i) => (
          <Fade key={n.id} as="li" delay={i * 90} className="relative">
            <span className="absolute -left-[1.42rem] top-3 h-1.5 w-1.5 rounded-full bg-signal" />
            <NoteShot note={n} index={i} />
          </Fade>
        ))}
      </ol>

      <Fade delay={620}>
        <p className="mt-8 text-faint">
          source:{" "}
          <a
            href="https://x.com/breezesk_"
            target="_blank"
            rel="noreferrer"
            className="text-muted underline decoration-hairline underline-offset-4 transition-colors hover:text-signal-ink"
          >
            @breezesk_
          </a>
          <span className="caret" />
        </p>
      </Fade>
    </Cmd>
  );
}

function NoteShot({ note, index }: { note: Note; index: number }) {
  return (
    <figure className="group">
      <figcaption className="mb-1.5 flex items-center justify-between gap-3">
        <span className="t-key text-faint">
          {String(index + 1).padStart(2, "0")}
          <span className="mx-2 text-signal-ink">·</span>
          {note.date}
        </span>
        {note.pinned && <span className="t-key text-signal-ink">pinned</span>}
      </figcaption>

      <Image
        src={note.img}
        alt={note.text}
        width={note.w}
        height={note.h}
        sizes="(max-width: 1024px) 92vw, 26vw"
        className="h-auto w-full border border-hairline transition-colors duration-300 group-hover:border-signal"
      />
    </figure>
  );
}
