import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { DivisionPanel } from "../_lib/panel";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Crypto trading journal";
  const description = "Crypto performance: win rate, equity curve, instrument breakdown and the full published trade log.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/crypto" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/crypto" }),
  };
}

export default function CryptoJournalPage() {
  return <DivisionPanel assetClass="crypto" />;
}
