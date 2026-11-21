import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { CalendarPage } from "../../_lib/calendar";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Forex trading calendar";
  const description = "Day-by-day published EURUSD results.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/forex/calendar" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/forex/calendar" }),
  };
}

export default function ForexCalendarPage({ searchParams }: PageProps<"/journal/forex/calendar">) {
  return <CalendarPage assetClass="forex" searchParams={searchParams} />;
}
