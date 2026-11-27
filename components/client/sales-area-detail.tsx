import { DashboardCard } from "@/components/client/dashboard-ui";
import {
  BaselinesTable,
  ImprovementsList,
  KpiPanel,
  MilestonesTable,
} from "@/components/client/implementation-records";
import { SalesAreaLinks } from "@/components/client/sales-area-links";
import type {
  ClientDashboardData,
  ClientSalesArea,
} from "@/lib/client-dashboard";

/** Client version of a three-area section: live records, not generic copy. */
export function ClientSalesAreaDetail({
  data,
  area,
}: {
  data: ClientDashboardData;
  area: ClientSalesArea;
}) {
  const kpiRows = area.kpis.flatMap((row) =>
    row.previous ? [row.latest, row.previous] : [row.latest],
  );

  const stats = [
    { label: "Implementation records", value: area.implementationCount },
    { label: "Open assigned actions", value: area.openActions },
    { label: "Tracked KPIs", value: area.kpiCount },
    { label: "Targets reached", value: area.targetsReached },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-admin-border bg-admin-surface px-4 py-4"
          >
            <p className="text-[11px] font-semibold tracking-[0.1em] text-admin-muted uppercase">
              {stat.label}
            </p>
            <p className="mt-3 text-[28px] leading-none font-bold text-admin-navy">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <SalesAreaLinks clientId={data.clientId} areas={data.salesAreas} />

      <DashboardCard
        title="Implementation information"
        description={`Baseline measurements and milestones linked to ${area.title}.`}
      >
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-[13px] font-bold text-admin-navy">
              Baselines
            </h3>
            <BaselinesTable rows={area.baselines} />
          </div>
          <div>
            <h3 className="mb-2 text-[13px] font-bold text-admin-navy">
              Schedule and ownership
            </h3>
            <MilestonesTable rows={area.milestones} />
          </div>
        </div>
      </DashboardCard>

      <DashboardCard
        title="Assigned actions"
        description="Improvements recorded for this area and the people responsible."
      >
        <ImprovementsList rows={area.actions} />
      </DashboardCard>

      <DashboardCard
        title="KPIs for this area"
        description="Latest measurements and progress against agreed targets."
      >
        <KpiPanel rows={kpiRows} />
      </DashboardCard>
    </div>
  );
}
