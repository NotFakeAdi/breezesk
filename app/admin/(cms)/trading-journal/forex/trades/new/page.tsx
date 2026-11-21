import type { Metadata } from "next";
import { Suspense } from "react";
import { TradeForm } from "@/components/admin/journal/trades/trade-form";
import { blankTradeForm } from "@/components/admin/journal/trades/trade-form-types";
import { Bone } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadEurUsdInstrument } from "@/lib/journal/server/trades";
import { loadTradeOptions } from "@/lib/journal/server/trade-options";

export const metadata: Metadata = { title: "New EURUSD trade" };

export default function NewForexTradePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Forex" title="New EURUSD trade" />
      <Suspense fallback={<Bone className="h-96 w-full" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireAdminPage();
  const [options, instrument] = await Promise.all([loadTradeOptions("forex"), loadEurUsdInstrument()]);
  return (
    <TradeForm
      assetClass="forex"
      initial={blankTradeForm(options.accounts[0]?.id)}
      options={options}
      forexInstrument={instrument}
      initialMedia={[]}
    />
  );
}
