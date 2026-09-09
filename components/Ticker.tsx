import { watchlist } from "@/lib/site";

/**
 * Symbol strip. Two identical tracks translated -50% so the seam is invisible.
 * Symbols only — no prices, because inventing quotes on a trader's site would
 * read as a fabricated track record.
 */
export default function Ticker() {
  const track = (
    <ul className="flex shrink-0 items-center" aria-hidden="true">
      {watchlist.map((sym) => (
        <li key={sym} className="flex items-center gap-3 px-5">
          <span className="text-[0.6875rem] tracking-[0.14em] text-muted">{sym}</span>
          <span className="h-1 w-1 rounded-full bg-signal/60" />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="relative overflow-hidden border-y border-hairline py-2">
      <div className="flex w-max animate-[ticker_38s_linear_infinite]">
        {track}
        {track}
      </div>
      <style>{`
        @keyframes ticker {
          from { transform: translate3d(0,0,0); }
          to   { transform: translate3d(-50%,0,0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-\[ticker_38s_linear_infinite\] { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
