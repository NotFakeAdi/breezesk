import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { TradesLogPage } from "../../_lib/trades-log";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Forex trade log";
  const description = "Every published EURUSD trade: direction, entries and exits, pips, net P&L and R.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/forex/trades" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/forex/trades" }),
  };
}

export default function ForexTradesPage({ searchParams }: PageProps<"/journal/forex/trades">) {
  return <TradesLogPage assetClass="forex" searchParams={searchParams} />;
}
