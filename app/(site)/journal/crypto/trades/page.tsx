import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { TradesLogPage } from "../../_lib/trades-log";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Crypto trade log";
  const description = "Every published crypto trade: direction, entries and exits, quantity, net P&L and R.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/crypto/trades" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/crypto/trades" }),
  };
}

export default function CryptoTradesPage({ searchParams }: PageProps<"/journal/crypto/trades">) {
  return <TradesLogPage assetClass="crypto" searchParams={searchParams} />;
}
