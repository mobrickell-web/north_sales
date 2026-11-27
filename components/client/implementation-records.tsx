import type {
  ClientBaseline,
  ClientImprovement,
  ClientKpi,
  ClientMilestone,
} from "@/lib/client-dashboard";

/** Presentational pieces shared by the client dashboard and area pages. */

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatNumber(value: number, unit?: string | null): string {
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function statusLabel(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function EmptyState({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-admin-border bg-admin-soft/40 px-4 py-6 text-center text-[14px] text-admin-muted">
      {message}
    </p>
  );
}

export function groupLatestKpis(rows: ClientKpi[]) {
  const byKey = new Map<string, ClientKpi[]>();
  for (const row of rows) {
    const list = byKey.get(row.metricKey) ?? [];
    list.push(row);
    byKey.set(row.metricKey, list);
  }

  return [...byKey.entries()].map(([metricKey, list]) => {
    const sorted = [...list].sort(
      (a, b) =>
        new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime(),
    );
    const latest = sorted[0];
    const previous = sorted[1];
    const delta = previous && latest ? latest.value - previous.value : null;
    return { metricKey, latest, previous, delta };
  });
}

export function BaselinesTable({ rows }: { rows: ClientBaseline[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState message="No baseline measurements have been published for your account yet." />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-[13px]">
        <thead className="text-[11px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
          <tr className="border-b border-admin-border-subtle">
            <th className="px-1 py-2 font-semibold">Metric</th>
            <th className="px-1 py-2 font-semibold">Value</th>
            <th className="px-1 py-2 font-semibold">Measured</th>
            <th className="px-1 py-2 font-semibold">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-admin-border-subtle text-admin-assessment-text last:border-0"
            >
              <td className="px-1 py-3">{row.label}</td>
              <td className="px-1 py-3">{formatNumber(row.value, row.unit)}</td>
              <td className="px-1 py-3">{formatDate(row.measuredAt)}</td>
              <td className="px-1 py-3 text-admin-muted">
                {row.source ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImprovementsList({ rows }: { rows: ClientImprovement[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState message="No agreed improvements have been published for your account yet." />
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-admin-border-subtle">
      {rows.map((row) => (
        <li
          key={row.id}
          className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-admin-assessment-text">
              {row.title}
            </p>
            {row.description ? (
              <p className="mt-1 text-[13px] leading-relaxed text-admin-muted">
                {row.description}
              </p>
            ) : null}
            <p className="mt-2 text-[12px] text-admin-muted">
              Owner:{" "}
              {[row.ownerName, row.ownerSide].filter(Boolean).join(" · ") ||
                "—"}
              {row.targetDate ? ` · Target ${formatDate(row.targetDate)}` : ""}
            </p>
          </div>
          <span className="shrink-0 text-[11px] font-semibold tracking-[0.08em] text-admin-gold-deep uppercase">
            {statusLabel(row.status)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function KpiPanel({ rows }: { rows: ClientKpi[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState message="No KPI measurements have been published for your account yet." />
    );
  }

  const groups = groupLatestKpis(rows);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {groups.map(({ metricKey, latest, previous, delta }) => (
        <article
          key={metricKey}
          className="rounded-xl border border-admin-border bg-admin-soft/30 px-4 py-4"
        >
          <p className="text-[11px] font-semibold tracking-[0.1em] text-admin-muted uppercase">
            {metricKey.replace(/_/g, " ")}
          </p>
          <p className="mt-3 text-[28px] leading-none font-bold text-admin-navy">
            {formatNumber(latest.value)}
          </p>
          <p className="mt-2 text-[12px] text-admin-muted">
            Measured {formatDate(latest.measuredAt)}
            {latest.target !== null
              ? ` · Target ${formatNumber(latest.target)}`
              : ""}
          </p>
          {delta !== null ? (
            <p
              className={`mt-3 text-[13px] font-medium ${
                delta >= 0 ? "text-emerald-700" : "text-red-600"
              }`}
            >
              {delta >= 0 ? "+" : ""}
              {formatNumber(delta)} vs prior ({formatDate(previous?.measuredAt)}
              )
            </p>
          ) : (
            <p className="mt-3 text-[13px] text-admin-muted">
              First recorded measurement
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

export function MilestonesTable({ rows }: { rows: ClientMilestone[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState message="No implementation schedule items have been published yet." />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-[13px]">
        <thead className="text-[11px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
          <tr className="border-b border-admin-border-subtle">
            <th className="px-1 py-2 font-semibold">Milestone</th>
            <th className="px-1 py-2 font-semibold">Start</th>
            <th className="px-1 py-2 font-semibold">Due</th>
            <th className="px-1 py-2 font-semibold">Owner</th>
            <th className="px-1 py-2 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-admin-border-subtle text-admin-assessment-text last:border-0"
            >
              <td className="px-1 py-3">{row.title}</td>
              <td className="px-1 py-3">{formatDate(row.startDate)}</td>
              <td className="px-1 py-3">{formatDate(row.dueDate)}</td>
              <td className="px-1 py-3 text-admin-muted">
                {[row.ownerName, row.ownerSide].filter(Boolean).join(" · ") ||
                  "—"}
              </td>
              <td className="px-1 py-3 font-medium text-admin-gold-deep">
                {statusLabel(row.status)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
