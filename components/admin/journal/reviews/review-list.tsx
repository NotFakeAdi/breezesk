import Link from "next/link";
import { Badge, Select } from "@/components/admin/ui";
import { REVIEW_SCOPES, type ReviewKind, type ReviewScope } from "@/lib/journal/constants";
import { listReviewPeriods } from "@/lib/journal/server/reviews";

const SCOPE_LABELS: Record<ReviewScope, string> = { forex: "Forex", crypto: "Crypto", combined: "Combined" };

export async function ReviewListBody({ kind, scope, basePath }: { kind: ReviewKind; scope: ReviewScope; basePath: string }) {
  const periods = await listReviewPeriods(kind, scope);

  return (
    <div className="space-y-4">
      <form method="get" className="flex items-end gap-3">
        <label className="flex flex-col gap-1 text-xs">
          <span className="meta">Scope</span>
          <Select name="scope" defaultValue={scope} className="h-9 w-40">
            {REVIEW_SCOPES.map((s) => (
              <option key={s} value={s}>
                {SCOPE_LABELS[s]}
              </option>
            ))}
          </Select>
        </label>
        <button type="submit" className="h-9 border border-ink px-4 text-sm hover:bg-paper-2">
          Apply
        </button>
      </form>

      {periods.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-ink">
                <th scope="col" className="label py-2 pr-4 font-semibold">
                  Period starting
                </th>
                <th scope="col" className="label py-2 pr-4 text-right font-semibold">
                  Trades
                </th>
                <th scope="col" className="label py-2 font-semibold">
                  Review
                </th>
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p.periodStart} className="border-b border-rule-soft">
                  <td className="py-2 pr-4">
                    <Link href={`${basePath}/${scope}/${p.periodStart}`} className="hover:underline hover:underline-offset-4">
                      {p.periodStart}
                    </Link>
                  </td>
                  <td className="py-2 pr-4 text-right font-mono tabular">{p.trades}</td>
                  <td className="py-2">
                    {p.review ? <Badge tone={p.review.publication === "published" ? "published" : "neutral"}>{p.review.publication}</Badge> : <span className="meta">Not written</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-sm text-muted">No {SCOPE_LABELS[scope].toLowerCase()} trades yet.</p>
      )}
    </div>
  );
}
