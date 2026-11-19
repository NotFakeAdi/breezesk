import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountFacts } from "@/components/admin/settings/account-facts";
import { PasswordForm, ProfileForm } from "@/components/admin/settings/account-forms";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/dal";
import { getAccountDetails } from "./data";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const { user } = await requireAdminPage();
  const account = await getAccountDetails(user.id);
  if (!account) redirect("/admin/login");
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Account" title="Your account" description="Your name, the email you sign in with, and your password." />
      <AccountFacts
        role={account.role}
        createdAt={account.createdAt}
        lastLoginAt={account.lastLoginAt}
        passwordChangedAt={account.passwordChangedAt}
      />
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        <Panel title="Profile">
          <ProfileForm initialName={account.name} initialEmail={account.email} />
        </Panel>
        <Panel title="Password" description="Changing it signs out every other device.">
          <PasswordForm email={account.email} />
        </Panel>
      </div>
      <p className="text-sm text-muted">
        Signed-in devices and recent sign-in attempts are on the{" "}
        <Link href="/admin/security" className="text-ink underline decoration-rule-soft underline-offset-4 hover:decoration-ink">
          Security
        </Link>{" "}
        page.
      </p>
    </div>
  );
}
