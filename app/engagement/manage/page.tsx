import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { EngagementDetailsManager } from "@/components/admin/engagement-details-manager";
import { getAccountHomePath, getServerAccount } from "@/lib/server-auth";

export const metadata: Metadata = {
  title: "Manage Engagement · North Point Sales Group",
  robots: { index: false, follow: false },
};

const IMPLEMENTATION_SPECIALIST = "IMPLEMENTATION_SPECIALIST";

export default async function ManageEngagementPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string | string[] }>;
}) {
  const query = await searchParams;
  const initialClientId =
    typeof query.client === "string" ? query.client : undefined;
  const account = await getServerAccount();
  if (!account) redirect("/login");

  const canManage =
    account.role === "SUPER_ADMIN" ||
    (account.role === "SALES_REPRESENTATIVE" &&
      account.position === IMPLEMENTATION_SPECIALIST);

  if (!canManage) redirect(getAccountHomePath(account));

  return (
    <EngagementDetailsManager
      adminName={account.name}
      initialClientId={initialClientId}
    />
  );
}
