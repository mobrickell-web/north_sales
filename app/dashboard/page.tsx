import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminDashboardShell } from "@/components/admin/admin-dashboard";
import { ClientDashboard } from "@/components/client/client-dashboard";
import { ProspectDashboard } from "@/components/client/prospect-dashboard";
import { getClientDashboard } from "@/lib/client-dashboard";
import { getServerAccount, isEads } from "@/lib/server-auth";

export const metadata: Metadata = {
  title: "Dashboard · North Point Sales Group",
  robots: { index: false, follow: false },
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string | string[] }>;
}) {
  const query = await searchParams;
  const initialClientId =
    typeof query.client === "string" ? query.client : undefined;
  const account = await getServerAccount();

  if (!account) redirect("/login");

  if (account.role === "USER") {
    const dashboard = await getClientDashboard();
    const data = dashboard.ok ? dashboard.data : null;
    const errorMessage = dashboard.ok ? undefined : dashboard.message;

    if (data?.isProspect) {
      return (
        <ProspectDashboard
          name={account.name}
          email={account.email}
          companyName={data.companyName}
          data={data}
          errorMessage={errorMessage}
        />
      );
    }

    return (
      <ClientDashboard
        name={account.name}
        email={account.email}
        data={data}
        errorMessage={errorMessage}
      />
    );
  }

  if (account.role === "SUPER_ADMIN") {
    return <AdminDashboardShell initialClientId={initialClientId} />;
  }

  if (isEads(account)) redirect("/leads");
  if (account.role === "SALES_REPRESENTATIVE") redirect("/");
  redirect("/login");
}
