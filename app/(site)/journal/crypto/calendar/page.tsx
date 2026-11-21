import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { CalendarPage } from "../../_lib/calendar";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Crypto trading calendar";
  const description = "Day-by-day published crypto results.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/crypto/calendar" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/crypto/calendar" }),
  };
}

export default function CryptoCalendarPage({ searchParams }: PageProps<"/journal/crypto/calendar">) {
  return <CalendarPage assetClass="crypto" searchParams={searchParams} />;
}
