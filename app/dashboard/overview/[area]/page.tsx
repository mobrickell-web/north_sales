import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AdminAlert } from "@/components/admin/admin-ui";
import { DashboardShell } from "@/components/client/dashboard-shell";
import { DashboardCard, LocalDate } from "@/components/client/dashboard-ui";
import { ClientSalesAreaDetail } from "@/components/client/sales-area-detail";
import { siteConfig } from "@/config/site";
import { getSalesArea } from "@/config/sales-areas";
import { getClientDashboard } from "@/lib/client-dashboard";
import { getServerAccount } from "@/lib/server-auth";

export const metadata: Metadata = {
  title: "Overview · North Point Sales Group",
  robots: { index: false, follow: false },
};

export default async function OverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ area: string }>;
  searchParams: Promise<{ client?: string | string[] }>;
}) {
  const account = await getServerAccount();
  if (!account) redirect("/login");

  const [{ area: areaId }, query] = await Promise.all([params, searchParams]);
  const area = getSalesArea(areaId);
  if (!area) notFound();

  const requestedClientId =
    typeof query.client === "string" ? query.client : null;
  const dashboard =
    account.role === "USER"
      ? await getClientDashboard()
      : requestedClientId
        ? await getClientDashboard(requestedClientId)
        : null;
  const data = dashboard?.ok ? dashboard.data : null;
  const clientArea =
    data && !data.isProspect
      ? (data.salesAreas.find((row) => row.id === area.id) ?? null)
      : null;

  // Same approved copy the website's "THREE CORE AREAS WE HELP IMPROVE"
  // section uses — no new content is authored here.
  const pillar = siteConfig.howItWorks.modalPillars.find(
    (row) => row.id === area.id,
  );
  if (!pillar) notFound();

  const backHref = requestedClientId
    ? `/dashboard?client=${encodeURIComponent(requestedClientId)}`
    : "/dashboard";
  const companyName = data?.engagement.companyName ?? data?.companyName;

  return (
    <DashboardShell
      viewer={{
        name: account.name,
        email: account.email,
        role: account.role,
        homePath: "/dashboard",
      }}
      active="dashboard"
      breadcrumb={area.title}
    >
      <div className="pt-6">
        <section>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold-deep uppercase">
            North Point Sales Group
          </p>
          <h1 className="mt-2 font-sans text-[26px] leading-tight font-bold tracking-[-0.03em] text-admin-navy sm:text-[32px]">
            {pillar.title}
          </h1>
          {companyName ? (
            <p className="mt-1 text-[14px] font-semibold text-admin-navy">
              {companyName}
            </p>
          ) : null}
          {data?.engagement.startDate && data.engagement.endDate ? (
            <p className="mt-1 text-[13px] text-admin-muted">
              <LocalDate value={data.engagement.startDate} /> –{" "}
              <LocalDate value={data.engagement.endDate} />
            </p>
          ) : null}
          <Link
            href={backHref}
            className="mt-3 inline-flex text-[12px] font-semibold text-admin-gold-deep hover:underline"
          >
            ← Back to dashboard
          </Link>
        </section>

        {dashboard && !dashboard.ok ? (
          <div className="mt-5">
            <AdminAlert tone="info">{dashboard.message}</AdminAlert>
          </div>
        ) : null}

        {clientArea && data ? (
          <div className="mt-6">
            <ClientSalesAreaDetail data={data} area={clientArea} />
          </div>
        ) : null}

        <div className="mt-6 space-y-6">
          <h2 className="font-sans text-[18px] font-bold text-admin-navy">
            {clientArea ? "What this area covers" : "Overview"}
          </h2>
          {pillar.bullets.map((bullet) =>
            "popout" in bullet && bullet.popout ? (
              <DashboardCard key={bullet.label} title={bullet.popout.title}>
                {bullet.popout.paragraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className="text-[14px] leading-relaxed text-admin-muted"
                  >
                    {paragraph}
                  </p>
                ))}
              </DashboardCard>
            ) : null,
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
