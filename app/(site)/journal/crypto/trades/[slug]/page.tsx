import type { Metadata } from "next";
import { formatDateKey, formatMoney } from "@/components/journal/format";
import { getPublicTradeFacts } from "@/lib/journal/server/facts";
import { getPublicTradeBySlug } from "@/lib/journal/server/public";
import { pageOpenGraph } from "@/lib/public/site";
import { loadTradeOr404, TradeDetailPage } from "../../../_lib/trade-detail";

export async function generateStaticParams() {
  const trades = await getPublicTradeFacts({ assetClass: "crypto" });
  return trades.length ? trades.map((t) => ({ slug: t.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/journal/crypto/trades/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const trade = await getPublicTradeBySlug("crypto", slug);
  if (!trade) return { title: "Trade not found" };
  const title = `${trade.instrument} ${trade.direction === "long" ? "long" : "short"} — ${formatDateKey(trade.tradeDate)}`;
  const description = `Net ${formatMoney(trade.netPnl, trade.currency)}. Published crypto trade from the trading journal.`;
  return {
    title,
    description,
    alternates: { canonical: `/journal/crypto/trades/${slug}` },
    openGraph: await pageOpenGraph({ title, description, path: `/journal/crypto/trades/${slug}` }),
  };
}

export default async function CryptoTradePage({ params }: PageProps<"/journal/crypto/trades/[slug]">) {
  const { slug } = await params;
  const trade = await loadTradeOr404("crypto", slug);
  return <TradeDetailPage assetClass="crypto" trade={trade} />;
}
