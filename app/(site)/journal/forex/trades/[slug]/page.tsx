import type { Metadata } from "next";
import { formatDateKey, formatMoney } from "@/components/journal/format";
import { getPublicTradeFacts } from "@/lib/journal/server/facts";
import { getPublicTradeBySlug } from "@/lib/journal/server/public";
import { pageOpenGraph } from "@/lib/public/site";
import { loadTradeOr404, TradeDetailPage } from "../../../_lib/trade-detail";

export async function generateStaticParams() {
  const trades = await getPublicTradeFacts({ assetClass: "forex" });
  return trades.length ? trades.map((t) => ({ slug: t.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/journal/forex/trades/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const trade = await getPublicTradeBySlug("forex", slug);
  if (!trade) return { title: "Trade not found" };
  const title = `${trade.instrument} ${trade.direction === "long" ? "long" : "short"} — ${formatDateKey(trade.tradeDate)}`;
  const description = `Net ${formatMoney(trade.netPnl, trade.currency)}${trade.pips !== null ? `, ${trade.pips} pips` : ""}. Published EURUSD trade from the trading journal.`;
  return {
    title,
    description,
    alternates: { canonical: `/journal/forex/trades/${slug}` },
    openGraph: await pageOpenGraph({ title, description, path: `/journal/forex/trades/${slug}` }),
  };
}

export default async function ForexTradePage({ params }: PageProps<"/journal/forex/trades/[slug]">) {
  const { slug } = await params;
  const trade = await loadTradeOr404("forex", slug);
  return <TradeDetailPage assetClass="forex" trade={trade} />;
}
