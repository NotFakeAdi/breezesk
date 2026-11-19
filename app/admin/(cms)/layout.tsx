import { Suspense } from "react";
import { AccountBlock, AccountBlockSkeleton, Brand } from "@/components/admin/shell/account-block";
import { AdminFrame } from "@/components/admin/shell/admin-frame";
import { ActiveNavMenu, NavMenu } from "@/components/admin/shell/sidebar-nav";

/**
 * CMS shell. Static on purpose: everything that reads the request (the
 * session, the current URL) sits behind its own <Suspense> boundary so the
 * frame prerenders. Every page still authorises itself with requireAdminPage().
 */
export default function CmsLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminFrame
      brand={<Brand />}
      nav={
        <Suspense fallback={<NavMenu pathname={null} status={null} />}>
          <ActiveNavMenu />
        </Suspense>
      }
      account={
        <Suspense fallback={<AccountBlockSkeleton />}>
          <AccountBlock />
        </Suspense>
      }
    >
      {children}
    </AdminFrame>
  );
}
