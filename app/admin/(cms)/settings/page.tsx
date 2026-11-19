import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/dal";

/** /admin/settings → the first Website settings page. */
export default async function SettingsIndexPage() {
  await requireAdminPage();
  redirect("/admin/settings/homepage");
}
