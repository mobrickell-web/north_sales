import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { DashboardCard } from "@/components/client/dashboard-ui";
import {
  SALES_AREAS,
  salesAreaHref,
  type SalesAreaId,
} from "@/config/sales-areas";

type AreaSummary = {
  id: SalesAreaId;
  openActions: number;
  kpiCount: number;
  implementationCount: number;
};

/**
 * Shared "three sections" block. Prospects see plain approved-content links;
 * clients see the same links carrying their client id plus live record counts.
 */
export function SalesAreaLinks({
  clientId,
  areas,
}: {
  clientId?: string | null;
  areas?: AreaSummary[];
}) {
  const summaries = new Map(areas?.map((area) => [area.id, area]));

  return (
    <DashboardCard
      title="Areas we help improve"
      description={
        areas
          ? "Open the implementation record, actions and KPIs for each area."
          : "Explore the three core areas of sales improvement."
      }
    >
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SALES_AREAS.map((area) => {
          const summary = summaries.get(area.id);
          return (
            <li key={area.id}>
              <Link
                href={salesAreaHref(area.id, clientId)}
                className="flex h-11 items-center justify-between rounded-lg border border-admin-border bg-admin-soft px-4 text-[13px] font-semibold text-admin-assessment-text transition-colors hover:bg-admin-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-gold"
              >
                {area.title}
                <ArrowRight className="size-3.5 text-admin-gold-deep" />
              </Link>
              {summary ? (
                <p className="mt-2 text-[11px] text-admin-muted">
                  {summary.openActions} actions · {summary.kpiCount} KPIs
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
