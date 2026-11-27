"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Filter,
  Printer,
  Search,
} from "lucide-react";

import { AdminAlert } from "@/components/admin/admin-ui";
import { AdminDropdown } from "@/components/admin/admin-dropdown";
import { DashboardShell } from "@/components/client/dashboard-shell";
import { SalesAreaLinks } from "@/components/client/sales-area-links";
import {
  DashboardCard,
  LocalDate,
  ScoreBar,
} from "@/components/client/dashboard-ui";
import {
  BaselinesTable,
  EmptyState,
  ImprovementsList,
  KpiPanel,
  MilestonesTable,
  formatDate,
  groupLatestKpis,
  statusLabel,
} from "@/components/client/implementation-records";
import type {
  ClientDashboardAssessmentHistoryItem,
  ClientDashboardData,
  ClientEngagementStep,
  ClientEngagementView,
  ClientReport,
} from "@/lib/client-dashboard";
import { downloadClientReport } from "@/lib/client-report-api";

const SCORE_MAX = 100;

function resultsHref(instanceId: string) {
  return `/dashboard/results/${encodeURIComponent(instanceId)}`;
}

function isCompleted(
  item: Pick<ClientDashboardAssessmentHistoryItem, "status" | "overallScore">,
) {
  return item.status === "COMPLETED" && item.overallScore != null;
}

function ReportsList({ rows }: { rows: ClientReport[] }) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (rows.length === 0) {
    return (
      <EmptyState message="No engagement reports have been published for your account yet." />
    );
  }

  const handleDownload = async (reportId: string) => {
    setDownloadError("");
    setDownloadingId(reportId);
    try {
      await downloadClientReport(reportId);
    } catch (cause) {
      setDownloadError(
        cause instanceof Error
          ? cause.message
          : "Could not download this report.",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {downloadError ? (
        <p role="alert" className="text-[13px] text-red-600">
          {downloadError}
        </p>
      ) : null}
      <ul className="flex flex-col divide-y divide-admin-border-subtle">
        {rows.map((row) => {
          const expanded = expandedId === row.id;
          return (
            <li
              key={row.id}
              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-admin-assessment-text">
                  {row.title}
                </p>
                <p className="mt-1 text-[12px] text-admin-muted">
                  {statusLabel(row.type)} · {row.period}
                  {row.publishedAt
                    ? ` · Published ${formatDate(row.publishedAt)}`
                    : ""}
                </p>
                {row.originalFileName ? (
                  <p className="mt-1 text-[12px] text-admin-muted">
                    File: {row.originalFileName}
                  </p>
                ) : null}
                {row.summary ? (
                  <p
                    className={`mt-2 text-[13px] leading-relaxed text-admin-muted ${
                      expanded ? "" : "line-clamp-2"
                    }`}
                  >
                    {row.summary}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {row.summary ? (
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : row.id)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-admin-border-strong bg-admin-surface px-3 text-[12px] font-semibold text-admin-assessment-text hover:bg-admin-soft"
                  >
                    {expanded ? "Hide summary" : "View"}
                  </button>
                ) : null}
                {row.canDownload ? (
                  <button
                    type="button"
                    onClick={() => void handleDownload(row.id)}
                    disabled={downloadingId === row.id}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-admin-assessment-gold px-3 text-[12px] font-semibold text-admin-surface hover:bg-admin-assessment-gold-hover disabled:opacity-60"
                  >
                    {downloadingId === row.id ? "Downloading…" : "Download"}
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EngagementSummaryCards({
  data,
  groups,
}: {
  data: ClientDashboardData;
  groups: ReturnType<typeof groupLatestKpis>;
}) {
  const tracked = groups.length;
  const withTargets = groups.filter(
    ({ latest }) => latest.target !== null,
  ).length;

  return (
    <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
      <section className="rounded-2xl border border-admin-border bg-admin-surface p-6 shadow-admin-card">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-muted uppercase">
          Tracked KPIs Improving
        </p>
        <p className="mt-5 text-[40px] leading-none font-bold text-admin-navy">
          {data.kpisImproving}
          <span className="text-[16px] font-semibold text-admin-muted">
            {" "}
            / {tracked}
          </span>
        </p>
        <p className="mt-4 text-[12px] text-admin-muted">
          Based on recorded measurements.
        </p>
      </section>

      <section className="rounded-2xl border border-admin-border bg-admin-surface p-6 shadow-admin-card">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-muted uppercase">
          Agreed Targets Reached
        </p>
        <p className="mt-5 text-[40px] leading-none font-bold text-admin-navy">
          {data.targetsReached}
          <span className="text-[16px] font-semibold text-admin-muted">
            {" "}
            / {withTargets}
          </span>
        </p>
        <p className="mt-4 text-[12px] text-admin-muted">
          Latest reading at or above target.
        </p>
      </section>

      <section className="rounded-2xl border border-admin-gold/50 bg-admin-warning-bg p-6 shadow-admin-card">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold-deep uppercase">
          Open Implementation Actions
        </p>
        <p className="mt-5 text-[40px] leading-none font-bold text-admin-navy">
          {data.openActions}
        </p>
        <a
          href="#implementation-table"
          className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-admin-gold-deep hover:underline"
        >
          View action items
          <ArrowRight className="size-3.5" />
        </a>
      </section>
    </div>
  );
}

function EngagementTimeline({
  engagement,
}: {
  engagement: ClientEngagementView;
}) {
  if (!engagement.configured) {
    return (
      <DashboardCard
        title="Engagement timeline"
        description="The agreed duration and progress of your engagement."
      >
        <EmptyState message="Engagement details have not been configured yet." />
      </DashboardCard>
    );
  }

  const elapsed = engagement.elapsedPercent ?? 0;
  return (
    <DashboardCard
      title="Engagement timeline"
      description="Time elapsed in the agreed engagement period — not work completed."
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-admin-muted uppercase">
            Agreed duration
          </p>
          <p className="mt-1 text-[22px] font-bold text-admin-navy">
            {engagement.durationLabel ?? "—"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-admin-muted uppercase">
            Current day
          </p>
          <p className="mt-1 text-[22px] font-bold text-admin-navy">
            {engagement.currentDay ?? "—"}
          </p>
        </div>
      </div>

      <p className="mt-4 text-[13px] text-admin-muted">
        <CalendarDays className="mr-1.5 inline size-3.5" />
        {formatDate(engagement.startDate)} – {formatDate(engagement.endDate)}
      </p>

      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-admin-soft">
        <div
          className="h-full rounded-full bg-admin-assessment-gold"
          style={{ width: `${elapsed}%` }}
        />
      </div>
      <p className="mt-2 text-[12px] text-admin-muted">
        {elapsed}% of engagement period elapsed
      </p>

      <div className="mt-4 rounded-lg border border-admin-border-subtle bg-admin-soft/40 px-4 py-3">
        <p className="text-[11px] font-semibold tracking-[0.1em] text-admin-muted uppercase">
          Progress review
        </p>
        <p className="mt-1 text-[14px] font-semibold text-admin-navy">
          {engagement.reviewStatus ?? "No progress review recorded"}
        </p>
        {engagement.reviewNote ? (
          <p className="mt-1 text-[13px] leading-relaxed text-admin-muted">
            {engagement.reviewNote}
          </p>
        ) : null}
      </div>
    </DashboardCard>
  );
}

function AssessmentImplementationTable({
  rows,
}: {
  rows: ClientEngagementStep[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [expanded, setExpanded] = useState<string | null>(null);

  const statuses = ["All", "Completed", "In review", "In progress", "Ongoing"];
  const filtered = rows.filter((row) => {
    const matchesStatus = status === "All" || row.status === status;
    const normalized = query.trim().toLowerCase();
    const matchesQuery =
      !normalized ||
      `${row.question} ${row.focus} ${row.ownerName ?? ""} ${row.status}`
        .toLowerCase()
        .includes(normalized);
    return matchesStatus && matchesQuery;
  });

  return (
    <DashboardCard
      title="Assessment & Implementation"
      description="The five agreed steps, their records, and review controls."
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-admin-subtle" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search findings"
            aria-label="Search findings"
            className="h-10 w-full rounded-lg border border-admin-border-strong bg-admin-surface pr-3 pl-9 text-[13px] outline-none focus:border-admin-info focus:ring-2 focus:ring-admin-info/15"
          />
        </label>
        <div className="w-full sm:w-[150px]">
          <AdminDropdown
            value={status}
            onChange={setStatus}
            options={statuses}
            icon={Filter}
            ariaLabel="Filter by status"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState message="No findings match your search." />
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[900px] w-full text-left text-[13px]">
            <thead className="text-[11px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
              <tr className="border-b border-admin-border-subtle">
                <th className="px-2 py-2 font-semibold">Step</th>
                <th className="px-2 py-2 font-semibold">Question</th>
                <th className="px-2 py-2 font-semibold">Focus</th>
                <th className="px-2 py-2 font-semibold">Priority</th>
                <th className="px-2 py-2 font-semibold">Owner</th>
                <th className="px-2 py-2 font-semibold">Status</th>
                <th className="px-2 py-2 font-semibold">Updated</th>
                <th className="px-2 py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr
                  key={row.step}
                  className="border-b border-admin-border-subtle text-admin-assessment-text last:border-0"
                >
                  <td className="px-2 py-3 font-semibold text-admin-gold-deep">
                    {row.step}
                  </td>
                  <td className="px-2 py-3">{row.question}</td>
                  <td className="px-2 py-3 text-admin-muted">{row.focus}</td>
                  <td className="px-2 py-3">{row.priority}</td>
                  <td className="px-2 py-3">{row.ownerName ?? "—"}</td>
                  <td className="px-2 py-3 font-medium text-admin-gold-deep">
                    {row.status}
                  </td>
                  <td className="px-2 py-3 text-admin-muted">
                    {formatDate(row.updatedAt)}
                  </td>
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpanded(expanded === row.step ? null : row.step)
                      }
                      className="cursor-pointer text-[12px] font-semibold text-admin-info hover:underline"
                    >
                      {expanded === row.step ? "Hide" : "More actions"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {expanded ? (
        <p className="mt-3 rounded-lg bg-admin-soft/50 px-4 py-3 text-[13px] text-admin-muted">
          {(() => {
            const row = rows.find((item) => item.step === expanded);
            return row
              ? `${row.step} · ${row.question} — owner ${row.ownerName ?? "not assigned"}, status ${row.status}.`
              : "";
          })()}
        </p>
      ) : null}
    </DashboardCard>
  );
}

export function ClientDashboard({
  name,
  email,
  data,
  errorMessage,
}: {
  name: string;
  email: string;
  data: ClientDashboardData | null;
  errorMessage?: string;
}) {
  const firstName = name.trim().split(/\s+/)[0] || name;
  const loadError =
    errorMessage ?? (!data ? "Unexpected error loading your dashboard." : null);

  const completed = (data?.assessments ?? [])
    .filter(isCompleted)
    .sort((a, b) => {
      const aTime = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
      const bTime = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
      return bTime - aTime;
    });

  const primary = data?.assessment ?? null;
  const primaryCompleted =
    primary?.status === "COMPLETED" && primary.result && primary.instanceId
      ? {
          instanceId: primary.instanceId,
          assessmentId: primary.assessmentId,
          assessmentTitle: primary.assessmentTitle,
          assessmentSlug: primary.assessmentSlug,
          status: primary.status,
          submittedAt: primary.submittedAt,
          overallScore: primary.result.overallScore,
        }
      : null;

  const latest = primaryCompleted ?? completed[0] ?? null;
  const previous = completed.find(
    (item) => item.instanceId !== latest?.instanceId,
  );
  const scoreDelta =
    latest?.overallScore != null && previous?.overallScore != null
      ? latest.overallScore - previous.overallScore
      : null;

  return (
    <DashboardShell
      viewer={{ name, email, role: "USER", homePath: "/dashboard" }}
      active="dashboard"
      breadcrumb="Client Dashboard"
    >
      <div className="pt-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <section>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold-deep uppercase">
              North Point Sales Group
            </p>
            <h1 className="mt-2 font-sans text-[26px] leading-tight font-bold tracking-[-0.03em] text-admin-navy sm:text-[32px]">
              Welcome, {firstName}
            </h1>
            {(data?.engagement.companyName ?? data?.companyName) ? (
              <p className="mt-1 text-[15px] font-semibold text-admin-navy">
                {data?.engagement.companyName ?? data?.companyName}
              </p>
            ) : null}
            {data?.engagement.startDate && data.engagement.endDate ? (
              <p className="mt-1 text-[13px] text-admin-muted">
                {formatDate(data.engagement.startDate)} –{" "}
                {formatDate(data.engagement.endDate)}
              </p>
            ) : null}
            <p className="mt-1 text-[13px] text-admin-muted">
              Review your Sales Alignment results and track how your scores
              change over time.
            </p>
          </section>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 w-fit shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-admin-border-strong bg-admin-surface px-4 text-[12px] font-semibold text-admin-assessment-text hover:bg-admin-soft"
          >
            <Printer className="size-4" />
            Print Report
          </button>
        </div>

        {loadError ? (
          <div className="mt-5">
            <AdminAlert>{loadError}</AdminAlert>
          </div>
        ) : null}

        <section id="sales-alignment-results" className="mt-7 scroll-mt-6">
          <h2 className="font-sans text-[18px] font-bold text-admin-navy">
            Sales Alignment Assessment Results
          </h2>
          <p className="mt-1 text-[13px] text-admin-muted">
            Your latest score and previous completed assessments.
          </p>
        </section>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          <section className="flex flex-col justify-between rounded-2xl bg-admin-sidebar p-6 text-admin-sidebar-text shadow-admin-card">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold uppercase">
              Latest Sales Alignment Score
            </p>
            {latest?.overallScore != null ? (
              <>
                <p className="mt-5 font-heading leading-none">
                  <span className="text-[56px] font-bold text-admin-gold">
                    {latest.overallScore}
                  </span>
                  <span className="text-[24px] text-admin-sidebar-text/80">
                    /{SCORE_MAX}
                  </span>
                </p>
                {latest.submittedAt ? (
                  <p className="mt-4 text-[12px] text-slate-400">
                    Taken <LocalDate value={latest.submittedAt} />
                  </p>
                ) : null}
                {latest.instanceId ? (
                  <Link
                    href={resultsHref(latest.instanceId)}
                    className="mt-4 inline-flex w-fit items-center gap-1.5 text-[12px] font-semibold text-admin-gold hover:underline"
                  >
                    View full results
                    <ArrowRight className="size-3.5" />
                  </Link>
                ) : null}
              </>
            ) : (
              <p className="mt-5 text-[14px] leading-relaxed text-slate-300">
                No results yet. When your North Point representative completes
                an assessment for you, your score will appear here.
              </p>
            )}
          </section>

          <section className="flex flex-col rounded-2xl border border-admin-border bg-admin-surface p-6 shadow-admin-card">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-muted uppercase">
              Assessments completed
            </p>
            <p className="mt-5 text-[48px] leading-none font-bold text-admin-navy">
              {completed.length}
            </p>
            <p className="mt-auto pt-4 text-[12px] text-admin-muted">
              {scoreDelta != null
                ? `Your latest score is ${scoreDelta >= 0 ? "+" : ""}${scoreDelta} versus your previous result.`
                : "Additional assessments completed by your representative will appear here for comparison."}
            </p>
          </section>

          <section className="flex flex-col rounded-2xl border border-admin-gold/50 bg-admin-warning-bg p-6 shadow-admin-card">
            <span className="flex size-10 items-center justify-center rounded-xl bg-admin-surface text-admin-gold-deep">
              <ClipboardList className="size-5" />
            </span>
            <h2 className="mt-4 text-[16px] font-bold text-admin-navy">
              {primary?.assessmentTitle ?? "Sales Alignment Assessment"}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-admin-muted">
              This is your primary assessment. Results are prepared by your
              North Point Admin or sales representative — you can review them
              here once they are complete.
            </p>
            {latest?.instanceId ? (
              <Link
                href={resultsHref(latest.instanceId)}
                className="mt-auto inline-flex h-10 w-fit items-center justify-center gap-2 rounded-lg bg-admin-assessment-gold px-4 text-[12px] font-semibold text-admin-surface transition-colors hover:bg-admin-assessment-gold-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-gold"
              >
                View latest results
                <ArrowRight className="size-3.5" />
              </Link>
            ) : (
              <p className="mt-auto pt-4 text-[12px] text-admin-muted">
                No completed results yet.
              </p>
            )}
          </section>
        </div>

        <div id="my-results" className="mt-6 scroll-mt-6">
          <DashboardCard
            title="My results"
            description="Every completed assessment linked to your account, latest first."
          >
            {completed.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-[14px] text-admin-muted">
                  {loadError
                    ? "Your results could not be loaded."
                    : "No assessment results yet. Your representative will complete assessments on your behalf."}
                </p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-admin-border-subtle">
                {completed.map((result) => (
                  <li key={result.instanceId}>
                    <Link
                      href={resultsHref(result.instanceId)}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg py-3.5 transition-colors hover:bg-admin-soft sm:grid-cols-[minmax(0,1fr)_180px_72px_24px] sm:px-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-admin-assessment-text">
                          {result.assessmentTitle}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-admin-muted">
                          {result.submittedAt ? (
                            <LocalDate value={result.submittedAt} />
                          ) : (
                            "Completed"
                          )}{" "}
                          · {statusLabel(result.status)}
                        </p>
                      </div>
                      <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                        <ScoreBar
                          score={result.overallScore ?? 0}
                          max={SCORE_MAX}
                          label="Overall score"
                        />
                      </div>
                      <p className="row-start-1 text-right text-[15px] font-bold text-admin-navy sm:row-start-auto">
                        {result.overallScore}
                        <span className="text-[12px] font-semibold text-admin-muted">
                          /{SCORE_MAX}
                        </span>
                      </p>
                      <ArrowRight
                        aria-hidden
                        className="hidden size-4 text-admin-subtle sm:block"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </DashboardCard>
        </div>

        {data ? (
          <div className="mt-6 space-y-6">
            <SalesAreaLinks clientId={data.clientId} areas={data.salesAreas} />

            <EngagementSummaryCards
              data={data}
              groups={groupLatestKpis(data.kpis)}
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <EngagementTimeline engagement={data.engagement} />
            </div>

            <div id="implementation-table" className="scroll-mt-6">
              <AssessmentImplementationTable rows={data.engagement.steps} />
            </div>

            <DashboardCard
              title="Performance baselines"
              description="The starting measurements for your engagement."
            >
              <BaselinesTable rows={data.baselines} />
            </DashboardCard>

            <DashboardCard
              title="Agreed improvements"
              description="Improvements currently being implemented with NPSG."
            >
              <ImprovementsList rows={data.improvements} />
            </DashboardCard>

            <DashboardCard
              title="KPI progress"
              description="Current performance measurements against prior readings."
            >
              <KpiPanel rows={data.kpis} />
            </DashboardCard>

            <DashboardCard
              title="Implementation schedule"
              description="Milestones and responsibilities for the engagement plan."
            >
              <MilestonesTable rows={data.milestones} />
            </DashboardCard>

            <DashboardCard
              title="Engagement reports"
              description="Published client-edition reports and recommendations."
            >
              <ReportsList rows={data.reports} />
            </DashboardCard>
          </div>
        ) : null}
      </div>
    </DashboardShell>
  );
}
