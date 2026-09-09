import Cmd from "./Cmd";
import Fade from "./Fade";
import { desks } from "@/lib/site";

export default function Desks() {
  return (
    <Cmd id="desks" cmd="cat desks.tsv" note={`${desks.length} rows`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] border-collapse text-left text-[0.8125rem]">
          <thead>
            <tr className="border-y border-hairline text-faint">
              <th className="w-10 py-2 pr-4 font-normal">#</th>
              <th className="w-40 py-2 pr-4 font-normal">SYMBOL</th>
              <th className="w-56 py-2 pr-4 font-normal">DESK</th>
              <th className="w-24 py-2 pr-4 font-normal">SINCE</th>
              <th className="w-28 py-2 pr-4 font-normal">STATUS</th>
              <th className="py-2 font-normal">NOTE</th>
            </tr>
          </thead>
          <tbody>
            {desks.map((d, i) => (
              <Fade
                key={d.sym}
                as="tr"
                delay={i * 70}
                className="group border-b border-hairline align-top transition-colors hover:bg-bg-2"
              >
                  <td className="py-3 pr-4 text-faint">{String(i + 1).padStart(2, "0")}</td>
                  <td className="py-3 pr-4 text-signal-ink">{d.sym}</td>
                  <td className="py-3 pr-4">{d.desk}</td>
                  <td className={`py-3 pr-4 ${d.pending ? "text-faint" : ""}`}>{d.since}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={d.status === "ACTIVE" ? "text-long" : "text-muted"}
                    >
                      {d.status}
                    </span>
                  </td>
                <td className="py-3 text-muted">{d.note}</td>
              </Fade>
            ))}
          </tbody>
        </table>
      </div>
    </Cmd>
  );
}
