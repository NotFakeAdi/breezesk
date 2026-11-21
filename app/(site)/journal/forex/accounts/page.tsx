import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { AccountsListPage } from "../../_lib/accounts-list";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Forex accounts";
  const description = "Public and partly-public Forex prop-firm and personal accounts.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/forex/accounts" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/forex/accounts" }),
  };
}

export default function ForexAccountsPage() {
  return <AccountsListPage assetClass="forex" />;
}
