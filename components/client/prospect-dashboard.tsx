"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Printer } from "lucide-react";

import { AdminAlert } from "@/components/admin/admin-ui";
import { DashboardShell } from "@/components/client/dashboard-shell";
import { SalesAreaLinks } from "@/components/client/sales-area-links";
import {
  LocalDate,
  ScoreBar,
  formatScore,
} from "@/components/client/dashboard-ui";
import type { ClientDashboardData } from "@/lib/client-dashboard";

const SCORE_MAX = 100;
const PILLAR_MAX = 10;

function resultsHref(instanceId: string) {
  return `/dashboard/results/${encodeURIComponent(instanceId)}`;
}

export function ProspectDashboard({
  name,
  email,
  companyName,
  data,
  errorMessage,
}: {
  name: string;
  email: string;
  companyName: string | null;
  data: ClientDashboardData;
  errorMessage?: string;
}) {
  const latest = data.assessments.find(
    (item) =>
      item.status === "COMPLETED" &&
      item.overallScore != null &&
      Boolean(item.instanceId),
  );
  const pillars =
    data.assessment?.instanceId === latest?.instanceId
      ? (data.assessment?.result?.sectionBreakdowns ?? [])
      : [];

  return (
    <DashboardShell
      viewer={{ name, email, role: "USER", homePath: "/dashboard" }}
      active="dashboard"
      breadcrumb="Prospect Dashboard"
    >
      <div className="pt-6">
        <section>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold-deep uppercase">
            North Point Sales Group
          </p>
          <h1 className="mt-2 font-sans text-[26px] leading-tight font-bold tracking-[-0.03em] text-admin-navy sm:text-[32px]">
            Prospect Dashboard
          </h1>
          <p className="mt-1 text-[14px] text-admin-muted">
            {name}
            {companyName ? ` · ${companyName}` : ""}
          </p>
        </section>

        {errorMessage ? (
          <div className="mt-5">
            <AdminAlert>{errorMessage}</AdminAlert>
          </div>
        ) : null}

        <section className="mt-6 rounded-2xl border border-admin-border bg-admin-surface p-6 shadow-admin-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold-deep uppercase">
                Assessment results
              </p>
              <h2 className="mt-1 text-[16px] font-bold text-admin-navy">
                {latest?.assessmentTitle ??
                  data.assessment?.assessmentTitle ??
                  "Sales Alignment Assessment"}
              </h2>
              {latest?.submittedAt ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-admin-muted">
                  <CalendarDays className="size-3.5" />
                  Completed <LocalDate value={latest.submittedAt} />
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-10 w-fit items-center justify-center gap-2 rounded-lg bg-admin-assessment-gold px-4 text-[12px] font-semibold text-admin-surface transition-colors hover:bg-admin-assessment-gold-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-gold"
            >
              <Printer className="size-3.5" />
              Print Results
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl bg-admin-sidebar p-6 text-admin-sidebar-text">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-admin-gold uppercase">
                Overall score
              </p>
              <p className="mt-4 font-heading leading-none">
                <span className="text-[48px] font-bold text-admin-gold">
                  {latest?.overallScore ?? "—"}
                </span>
                <span className="text-[20px] text-admin-sidebar-text/80">
                  /{SCORE_MAX}
                </span>
              </p>
            </div>

            {pillars.map((pillar) => (
              <div
                key={pillar.id}
                className="rounded-2xl border border-admin-border p-6"
              >
                <p className="text-[13px] font-extrabold tracking-[0.1em] text-admin-navy uppercase">
                  {pillar.title}
                </p>
                <p className="mt-4 leading-none">
                  <span className="text-[32px] font-bold text-admin-navy">
                    {formatScore(pillar.score)}
                  </span>
                  <span className="text-[14px] font-semibold text-admin-muted">
                    /{PILLAR_MAX}
                  </span>
                </p>
                <div className="mt-3">
                  <ScoreBar
                    score={pillar.score}
                    max={PILLAR_MAX}
                    label={`${pillar.title} score`}
                  />
                </div>
              </div>
            ))}
          </div>

          {latest?.instanceId ? (
            <Link
              href={resultsHref(latest.instanceId)}
              className="mt-5 inline-flex w-fit items-center gap-1.5 text-[12px] font-semibold text-admin-gold-deep hover:underline"
            >
              View full results
              <ArrowRight className="size-3.5" />
            </Link>
          ) : null}
        </section>

        <div className="mt-6">
          <SalesAreaLinks />
        </div>
      </div>
    </DashboardShell>
  );
}
