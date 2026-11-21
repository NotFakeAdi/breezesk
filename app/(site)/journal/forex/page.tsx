import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { DivisionPanel } from "../_lib/panel";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Forex trading journal";
  const description = "EURUSD performance: win rate, equity curve, sessions and the full published trade log.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/forex" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/forex" }),
  };
}

export default function ForexJournalPage() {
  return <DivisionPanel assetClass="forex" />;
}
