import type { Metadata } from "next";
import { pageOpenGraph } from "@/lib/public/site";
import { AccountsListPage } from "../../_lib/accounts-list";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Crypto accounts";
  const description = "Public and partly-public crypto prop-firm and personal accounts.";
  return {
    title,
    description,
    alternates: { canonical: "/journal/crypto/accounts" },
    openGraph: await pageOpenGraph({ title, description, path: "/journal/crypto/accounts" }),
  };
}

export default function CryptoAccountsPage() {
  return <AccountsListPage assetClass="crypto" />;
}
