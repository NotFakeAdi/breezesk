import Fade from "./Fade";

/**
 * A section, printed as a shell command and its output.
 */
export default function Cmd({
  id,
  cmd,
  children,
  note,
}: {
  id: string;
  cmd: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="border-t border-hairline">
      <div className="mx-auto max-w-[1800px] px-4 py-12 md:px-6 md:py-16">
        <Fade>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="prompt text-fg">{cmd}</p>
            {note && <span className="t-key text-faint">{note}</span>}
          </div>
        </Fade>

        <div className="mt-7">{children}</div>
      </div>
    </section>
  );
}
