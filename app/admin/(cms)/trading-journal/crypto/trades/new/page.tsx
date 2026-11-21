import type { Metadata } from "next";
import { Suspense } from "react";
import { TradeForm } from "@/components/admin/journal/trades/trade-form";
import { blankTradeForm } from "@/components/admin/journal/trades/trade-form-types";
import { Bone } from "@/components/admin/skeletons";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { loadTradeOptions } from "@/lib/journal/server/trade-options";

export const metadata: Metadata = { title: "New crypto trade" };

export default function NewCryptoTradePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Crypto" title="New crypto trade" />
      <Suspense fallback={<Bone className="h-96 w-full" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireAdminPage();
  const options = await loadTradeOptions("crypto");
  return <TradeForm assetClass="crypto" initial={blankTradeForm(options.accounts[0]?.id)} options={options} forexInstrument={null} initialMedia={[]} />;
}
